// database.js - aqui ficam as tabelas e os produtos de exemplo
// O SQLite guarda tudo em um arquivo chamado pastelaria.db

// O Node já traz o SQLite dentro dele, então não precisa instalar biblioteca extra
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync('pastelaria.db');

// db.exec executa vários comandos SQL de uma vez.
// O "IF NOT EXISTS" faz só criar se a tabela não existir, então reiniciar não apaga nada.
db.exec(`
  CREATE TABLE IF NOT EXISTS produtos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    descricao TEXT,
    preco REAL NOT NULL
  );

  CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    senha TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessoes (
    token TEXT PRIMARY KEY,
    usuario_id INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS pedidos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pendente',
    total_centavos INTEGER NOT NULL,
    criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS itens_pedido (
    pedido_id INTEGER NOT NULL,
    produto_id INTEGER NOT NULL,
    nome TEXT NOT NULL,
    quantidade INTEGER NOT NULL,
    preco_centavos INTEGER NOT NULL
  );
`);

// Padrão usado em todo o backend:
//   db.prepare(sql)  -> prepara o comando (os "?" são espaços para valores)
//   .get()    -> traz UMA linha (ex: contar produtos)
//   .all()    -> traz VÁRIAS linhas (ex: listar produtos)
//   .run(...) -> executa e grava (INSERT/UPDATE/DELETE)
// Contamos os produtos: se o cardápio estiver vazio, colocamos os exemplos.
const quantidade = db.prepare('SELECT COUNT(*) AS total FROM produtos').get().total;

if (quantidade === 0) {
  const inserir = db.prepare('INSERT INTO produtos (nome, descricao, preco) VALUES (?, ?, ?)');

  // Cada .run() preenche os três "?" com os valores do produto.
  inserir.run('Pastel de carne', 'Carne moída, cebola e azeitona', 8.0);
  inserir.run('Pastel de queijo', 'Queijo muçarela', 7.0);
  inserir.run('Pastel de frango', 'Frango desfiado com catupiry', 9.0);
  inserir.run('Pastel de chocolate', 'Chocolate derretido', 9.5);
  inserir.run('Café expresso', 'Café forte em xícara pequena', 4.0);
  inserir.run('Suco de laranja', 'Suco natural 300ml', 7.5);
}

module.exports = db;
