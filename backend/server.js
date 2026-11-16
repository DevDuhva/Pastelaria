// server.js - arquivo principal da nossa API (backend)

const express = require('express');
const cors = require('cors');
const db = require('./database');

const app = express();

// cors: permite que o celular/app consiga conversar com a API
app.use(cors());

// express.json(): permite ler os dados que vêm no corpo das requisições
app.use(express.json());

// ---------------------------------------------------------------
// ROTAS (os "caminhos" que o app chama)
// ---------------------------------------------------------------

// LISTAR TODOS OS PRODUTOS  ->  GET /produtos
app.get('/produtos', (req, res) => {
  const produtos = db.prepare('SELECT * FROM produtos').all();
  res.json(produtos);
});

// BUSCAR UM PRODUTO PELO ID  ->  GET /produtos/1
app.get('/produtos/:id', (req, res) => {
  const produto = db.prepare('SELECT * FROM produtos WHERE id = ?').get(req.params.id);

  if (produto) {
    res.json(produto);
  } else {
    res.status(404).json({ mensagem: 'Produto não encontrado' });
  }
});

// CRIAR UM PRODUTO  ->  POST /produtos
app.post('/produtos', (req, res) => {
  const { nome, descricao, preco } = req.body;

  if (!nome || !preco) {
    return res.status(400).json({ mensagem: 'Nome e preço são obrigatórios' });
  }

  const resultado = db.prepare(
    'INSERT INTO produtos (nome, descricao, preco) VALUES (?, ?, ?)'
  ).run(nome, descricao, preco);

  res.status(201).json({ id: resultado.lastInsertRowid, nome, descricao, preco });
});

// ATUALIZAR UM PRODUTO  ->  PUT /produtos/1
app.put('/produtos/:id', (req, res) => {
  const { nome, descricao, preco } = req.body;

  const resultado = db.prepare(
    'UPDATE produtos SET nome = ?, descricao = ?, preco = ? WHERE id = ?'
  ).run(nome, descricao, preco, req.params.id);

  if (resultado.changes > 0) {
    res.json({ mensagem: 'Produto atualizado com sucesso' });
  } else {
    res.status(404).json({ mensagem: 'Produto não encontrado' });
  }
});

// APAGAR UM PRODUTO  ->  DELETE /produtos/1
app.delete('/produtos/:id', (req, res) => {
  const resultado = db.prepare('DELETE FROM produtos WHERE id = ?').run(req.params.id);

  if (resultado.changes > 0) {
    res.json({ mensagem: 'Produto removido com sucesso' });
  } else {
    res.status(404).json({ mensagem: 'Produto não encontrado' });
  }
});

// ---------------------------------------------------------------
// Inicia o servidor
// O '0.0.0.0' é importante para o celular conseguir acessar pela rede
// ---------------------------------------------------------------
const porta = 3000;

app.listen(porta, '0.0.0.0', () => {
  console.log(`API da pastelaria rodando em http://localhost:${porta}`);
});
