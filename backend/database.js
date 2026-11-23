// database.js - configuração do banco de dados
// Usamos o SQLite: ele guarda tudo em um arquivo chamado pastelaria.db.
// Não precisa instalar servidor de banco, é só um arquivo na pasta.

const Database = require('better-sqlite3');

// Abre o arquivo do banco (se não existir, o SQLite cria um)
const db = new Database(process.env.PASTELARIA_DB || require('node:path').join(__dirname, 'pastelaria.db'));

// Cria a tabela de produtos, caso ela ainda não exista
db.exec(`
  CREATE TABLE IF NOT EXISTS produtos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    descricao TEXT,
    preco REAL NOT NULL
  );
`);

// Se a tabela estiver vazia, coloca alguns produtos de exemplo.
// Isso evita que o app abra com a tela em branco na primeira vez.
const total = db.prepare('SELECT COUNT(*) AS quantidade FROM produtos').get().quantidade;

db.exec('CREATE TABLE IF NOT EXISTS configuracao (chave TEXT PRIMARY KEY)');
const seed = db.transaction(() => {
  const marker = db.prepare("INSERT OR IGNORE INTO configuracao VALUES ('cardapio_inicial')").run();
  if (!marker.changes || total > 0) return;
  const inserir = db.prepare(
    'INSERT INTO produtos (nome, descricao, preco) VALUES (?, ?, ?)'
  );

  inserir.run('Pastel de carne', 'Carne moída, cebola e azeitona', 8.0);
  inserir.run('Pastel de queijo', 'Queijo muçarela', 7.0);
  inserir.run('Pastel de frango', 'Frango desfiado com catupiry', 9.0);
  inserir.run('Pastel de chocolate', 'Chocolate derretido', 9.5);
  inserir.run('Café expresso', 'Café forte em xícara pequena', 4.0);
  inserir.run('Suco de laranja', 'Suco natural 300ml', 7.5);
});

seed.immediate();

module.exports = db;
