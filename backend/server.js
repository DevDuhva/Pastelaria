const express = require('express');
const cors = require('cors');
const db = require('./database');
const { authRoutes, requireSession } = require('./auth');
const orderRoutes = require('./orders');

const app = express();
app.use(cors());
app.use(express.json());
authRoutes(app);
orderRoutes(app);

app.get('/produtos', (req, res) => {
  res.json(db.prepare('SELECT * FROM produtos ORDER BY id').all());
});

app.get('/produtos/:id', (req, res) => {
  const produto = db.prepare('SELECT * FROM produtos WHERE id = ?').get(req.params.id);
  if (!produto) return res.status(404).json({ mensagem: 'Produto não encontrado.' });
  res.json(produto);
});

function readProduct(req, res, next) {
  const { nome, descricao, preco } = req.body ?? {};
  if (typeof nome !== 'string' || !nome.trim() || nome.trim().length > 100 ||
      (descricao != null && (typeof descricao !== 'string' || descricao.length > 400)) ||
      typeof preco !== 'number' || !Number.isFinite(preco) || preco < 0.01 || preco > 100000) {
    return res.status(400).json({ mensagem: 'Informe um nome e um preço válido para o produto.' });
  }
  req.produto = { nome: nome.trim(), descricao: descricao?.trim() ?? '', preco: Math.round(preco * 100) / 100 };
  next();
}

app.post('/produtos', requireSession, readProduct, (req, res) => {
  const { nome, descricao, preco } = req.produto;
  const result = db.prepare('INSERT INTO produtos (nome, descricao, preco) VALUES (?, ?, ?)').run(nome, descricao, preco);
  res.status(201).json({ id: result.lastInsertRowid, ...req.produto });
});

app.put('/produtos/:id', requireSession, readProduct, (req, res) => {
  const { nome, descricao, preco } = req.produto;
  const result = db.prepare('UPDATE produtos SET nome = ?, descricao = ?, preco = ? WHERE id = ?')
    .run(nome, descricao, preco, req.params.id);
  if (!result.changes) return res.status(404).json({ mensagem: 'Produto não encontrado.' });
  res.json({ mensagem: 'Produto atualizado com sucesso.' });
});

app.delete('/produtos/:id', requireSession, (req, res) => {
  const result = db.prepare('DELETE FROM produtos WHERE id = ?').run(req.params.id);
  if (!result.changes) return res.status(404).json({ mensagem: 'Produto não encontrado.' });
  res.json({ mensagem: 'Produto removido com sucesso.' });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.parse.failed') return res.status(400).json({ mensagem: 'Dados inválidos.' });
  console.error(error);
  res.status(500).json({ mensagem: 'O servidor não conseguiu concluir a operação.' });
});

const porta = process.env.PORT || 3000;
app.listen(porta, '0.0.0.0', () => {
  console.log(`API da pastelaria rodando em http://localhost:${porta}`);
});
