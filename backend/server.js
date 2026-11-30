// server.js - todas as rotas da API ficam aqui
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const db = require('./database');

const app = express();
app.use(cors());
app.use(express.json());

// ------------------------------------------------------------------
// "Porteiro" das rotas protegidas.
// Como usar: colocar usuarioLogado no meio da rota, antes da função final.
// Exemplo: app.post('/produtos', usuarioLogado, (req, res) => { ... })
// Ele checa o token; se estiver ok, guarda req.usuarioId e chama next() para
// a rota continuar. Se não estiver, responde 401 e a rota nem chega a rodar.
// ------------------------------------------------------------------
function usuarioLogado(req, res, next) {
  // O app manda o token assim: Authorization: Bearer abc123...
  const header = req.get('Authorization') || '';
  const token = header.replace('Bearer ', '');

  const sessao = db.prepare('SELECT usuario_id FROM sessoes WHERE token = ?').get(token);

  if (!sessao) {
    return res.status(401).json({ mensagem: 'Entre na sua conta para continuar.' });
  }

  req.usuarioId = sessao.usuario_id;
  next();
}

// Gera o "crachá" do login: um texto aleatório (token) salvo na tabela sessoes.
// Chamada no cadastro e no login. O token volta para o app, que o envia em
// todas as requisições protegidas dentro do cabeçalho Authorization.
function criarSessao(id) {
  const token = crypto.randomBytes(16).toString('hex');
  db.prepare('INSERT INTO sessoes (token, usuario_id) VALUES (?, ?)').run(token, id);
  return token;
}

// ------------------------------------------------------------------
// CONTAS
// ------------------------------------------------------------------

// Criar conta
app.post('/cadastro', (req, res) => {
  const { nome, email, senha } = req.body;

  if (!nome || !email || !senha) {
    return res.status(400).json({ mensagem: 'Preencha nome, e-mail e senha.' });
  }

  const existe = db.prepare('SELECT id FROM usuarios WHERE email = ?').get(email);
  if (existe) {
    return res.status(409).json({ mensagem: 'Já existe uma conta com esse e-mail.' });
  }

  // Em um sistema real a senha nunca seria salva assim.
 
  const resultado = db.prepare('INSERT INTO usuarios (nome, email, senha) VALUES (?, ?, ?)')
    .run(nome, email, senha);

  // lastInsertRowid é o id que o banco gerou automaticamente para esse novo usuário.
  const id = resultado.lastInsertRowid;
  res.status(201).json({
    usuario: { id, nome, email },
    token: criarSessao(id),
  });
});

// Fazer login
app.post('/login', (req, res) => {
  const { email, senha } = req.body;

  const usuario = db.prepare('SELECT * FROM usuarios WHERE email = ? AND senha = ?')
    .get(email, senha);

  if (!usuario) {
    return res.status(401).json({ mensagem: 'E-mail ou senha incorretos.' });
  }

  res.json({
    usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email },
    token: criarSessao(usuario.id),
  });
});

// Sair da conta
app.post('/logout', usuarioLogado, (req, res) => {
  const token = req.get('Authorization').replace('Bearer ', '');
  db.prepare('DELETE FROM sessoes WHERE token = ?').run(token);
  res.sendStatus(204);
});

// ------------------------------------------------------------------
// PRODUTOS (cardápio)
// ------------------------------------------------------------------

// Listar produtos
app.get('/produtos', (req, res) => {
  const produtos = db.prepare('SELECT * FROM produtos ORDER BY id').all();
  res.json(produtos);
});

// Buscar um produto pelo id
app.get('/produtos/:id', (req, res) => {
  const produto = db.prepare('SELECT * FROM produtos WHERE id = ?').get(req.params.id);
  if (!produto) return res.status(404).json({ mensagem: 'Produto não encontrado.' });
  res.json(produto);
});

// Cadastrar produto
app.post('/produtos', usuarioLogado, (req, res) => {
  const { nome, descricao, preco } = req.body;
  if (!nome || !preco) {
    return res.status(400).json({ mensagem: 'Informe o nome e o preço do produto.' });
  }

  const resultado = db.prepare('INSERT INTO produtos (nome, descricao, preco) VALUES (?, ?, ?)')
    .run(nome, descricao, preco);

  res.status(201).json({ id: resultado.lastInsertRowid, nome, descricao, preco });
});

// Editar produto
app.put('/produtos/:id', usuarioLogado, (req, res) => {
  const { nome, descricao, preco } = req.body;

  const resultado = db.prepare(
    'UPDATE produtos SET nome = ?, descricao = ?, preco = ? WHERE id = ?'
  ).run(nome, descricao, preco, req.params.id);

  // "changes" diz quantas linhas foram alteradas. Se for 0, o id não existia.
  if (!resultado.changes) {
    return res.status(404).json({ mensagem: 'Produto não encontrado.' });
  }
  res.json({ mensagem: 'Produto atualizado com sucesso.' });
});

// Apagar produto
app.delete('/produtos/:id', usuarioLogado, (req, res) => {
  const resultado = db.prepare('DELETE FROM produtos WHERE id = ?').run(req.params.id);

  if (!resultado.changes) {
    return res.status(404).json({ mensagem: 'Produto não encontrado.' });
  }
  res.json({ mensagem: 'Produto removido com sucesso.' });
});

// ------------------------------------------------------------------
// PEDIDOS
// ------------------------------------------------------------------

// Listar os pedidos da conta logada
app.get('/pedidos', usuarioLogado, (req, res) => {
  const pedidos = db.prepare('SELECT * FROM pedidos WHERE usuario_id = ? ORDER BY id DESC')
    .all(req.usuarioId);

  const buscarItens = db.prepare('SELECT * FROM itens_pedido WHERE pedido_id = ?');

  // O map percorre os pedidos e monta um objeto novo para cada um.
  // "...pedido" copia os dados do pedido e acrescenta o campo "itens" com os produtos dele.
  // É o que o app precisa para mostrar "2 × Pastel de queijo" dentro do pedido.
  const resultado = pedidos.map(pedido => ({
    ...pedido,
    itens: buscarItens.all(pedido.id),
  }));

  res.json(resultado);
});

// Criar um pedido a partir do carrinho
app.post('/pedidos', usuarioLogado, (req, res) => {
  const itens = req.body.itens;
  if (!itens || !itens.length) {
    return res.status(400).json({ mensagem: 'O carrinho está vazio.' });
  }

  // Busca cada produto no banco para pegar o preço atual
  const itensDoPedido = [];
  let total = 0;

  for (const item of itens) {
    const produto = db.prepare('SELECT id, nome, preco FROM produtos WHERE id = ?')
      .get(item.produto_id);

    if (!produto) {
      return res.status(404).json({ mensagem: 'Um produto do carrinho não existe mais.' });
    }

    // Guardar em centavos (inteiro) evita erro de arredondamento com decimais.
    // R$ 8,50 vira 850; o app só formata de novo na hora de mostrar.
    const centavos = Math.round(produto.preco * 100);
    total += centavos * item.quantidade;

    itensDoPedido.push({
      produto_id: produto.id,
      nome: produto.nome,
      quantidade: item.quantidade,
      preco_centavos: centavos,
    });
  }

  // Grava o pedido e depois grava os itens dele.
  // São duas tabelas diferentes: "pedidos" (o resumo) e "itens_pedido" (cada produto).
  // O id do pedido recém-criado serve para ligar os itens a ele.
  const pedido = db.prepare('INSERT INTO pedidos (usuario_id, total_centavos) VALUES (?, ?)')
    .run(req.usuarioId, total);
  const id = pedido.lastInsertRowid;

  const inserirItem = db.prepare(
    'INSERT INTO itens_pedido (pedido_id, produto_id, nome, quantidade, preco_centavos) VALUES (?, ?, ?, ?, ?)'
  );

  for (const item of itensDoPedido) {
    inserirItem.run(id, item.produto_id, item.nome, item.quantidade, item.preco_centavos);
  }

  res.status(201).json({
    id: id,
    status: 'pendente',
    total_centavos: total,
    criado_em: new Date().toISOString(),
    itens: itensDoPedido,
  });
});

// Simular pagamento de um pedido
app.patch('/pedidos/:id/pagar', usuarioLogado, (req, res) => {
  // O "AND usuario_id = ?" garante que a pessoa só consiga pagar os PRÓPRIOS pedidos.
  db.prepare("UPDATE pedidos SET status = 'pago' WHERE id = ? AND usuario_id = ?")
    .run(req.params.id, req.usuarioId);

  const pedido = db.prepare('SELECT * FROM pedidos WHERE id = ? AND usuario_id = ?')
    .get(req.params.id, req.usuarioId);

  if (!pedido) {
    return res.status(404).json({ mensagem: 'Pedido não encontrado.' });
  }

  pedido.itens = db.prepare('SELECT * FROM itens_pedido WHERE pedido_id = ?').all(pedido.id);
  res.json(pedido);
});

// ------------------------------------------------------------------
// Inicia o servidor
// ------------------------------------------------------------------
// O '0.0.0.0' faz o servidor escutar na rede, não só no localhost.
// Sem isso o celular não conseguiria acessar a API pelo IP do computador.
app.listen(3000, '0.0.0.0', () => {
  console.log('API da pastelaria rodando em http://localhost:3000');
});
