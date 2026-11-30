// server.js - todas as rotas da API ficam aqui
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
const db = require('./database');

const app = express();
app.use(cors());
app.use(express.json());

// ------------------------------------------------------------------
// Função que verifica se o usuário está logado
// (nas rotas que precisam de conta, a gente chama ela no meio do caminho)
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

// Gera um token aleatório e salva a sessão do usuário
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
  // Aqui é só um projeto de aula, para manter o código simples.
  const resultado = db.prepare('INSERT INTO usuarios (nome, email, senha) VALUES (?, ?, ?)')
    .run(nome, email, senha);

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

  // Para cada pedido, busca os itens dele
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

    const centavos = Math.round(produto.preco * 100);
    total += centavos * item.quantidade;

    itensDoPedido.push({
      produto_id: produto.id,
      nome: produto.nome,
      quantidade: item.quantidade,
      preco_centavos: centavos,
    });
  }

  // Grava o pedido e depois grava os itens dele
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
app.listen(3000, '0.0.0.0', () => {
  console.log('API da pastelaria rodando em http://localhost:3000');
});
