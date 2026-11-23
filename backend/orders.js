const db = require('./database');
const { requireSession } = require('./auth');

db.exec(`
  CREATE TABLE IF NOT EXISTS pedidos (
    id INTEGER PRIMARY KEY, usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
    status TEXT NOT NULL DEFAULT 'pendente' CHECK(status IN ('pendente', 'pago')),
    total_centavos INTEGER NOT NULL, criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS itens_pedido (
    pedido_id INTEGER NOT NULL REFERENCES pedidos(id), produto_id INTEGER NOT NULL,
    nome TEXT NOT NULL, quantidade INTEGER NOT NULL, preco_centavos INTEGER NOT NULL,
    PRIMARY KEY (pedido_id, produto_id)
  );
`);

const findProduct = db.prepare('SELECT id, nome, preco FROM produtos WHERE id = ?');
const insertOrder = db.prepare('INSERT INTO pedidos (usuario_id, total_centavos) VALUES (?, ?)');
const insertItem = db.prepare('INSERT INTO itens_pedido VALUES (?, ?, ?, ?, ?)');
const listItems = db.prepare('SELECT produto_id, nome, quantidade, preco_centavos FROM itens_pedido WHERE pedido_id = ?');
const findOrder = db.prepare('SELECT id, status, total_centavos, criado_em FROM pedidos WHERE id = ? AND usuario_id = ?');

function withItems(order) {
  return { ...order, itens: listItems.all(order.id) };
}

const createOrder = db.transaction((userId, cart) => {
  const items = cart.map(({ produto_id, quantidade }) => {
    const product = findProduct.get(produto_id);
    return product && { ...product, quantidade, centavos: Math.round(product.preco * 100) };
  });
  if (items.some(item => !item)) return null;
  const total = items.reduce((sum, item) => sum + item.centavos * item.quantidade, 0);
  const { lastInsertRowid: id } = insertOrder.run(userId, total);
  for (const item of items) insertItem.run(id, item.id, item.nome, item.quantidade, item.centavos);
  return withItems(findOrder.get(id, userId));
});

function orderRoutes(app) {
  app.get('/pedidos', requireSession, (req, res) => {
    const orders = db.prepare('SELECT id, status, total_centavos, criado_em FROM pedidos WHERE usuario_id = ? ORDER BY id DESC')
      .all(req.session.usuario_id);
    res.json(orders.map(withItems));
  });

  app.post('/pedidos', requireSession, (req, res) => {
    const { itens } = req.body ?? {};
    if (!Array.isArray(itens) || !itens.length || itens.length > 100 ||
        itens.some(item => !Number.isSafeInteger(item?.produto_id) || item.produto_id < 1 ||
          !Number.isInteger(item.quantidade) || item.quantidade < 1 || item.quantidade > 99) ||
        new Set(itens.map(item => item.produto_id)).size !== itens.length) {
      return res.status(400).json({ mensagem: 'Revise os itens e as quantidades do carrinho.' });
    }
    const order = createOrder.immediate(req.session.usuario_id, itens);
    if (!order) return res.status(409).json({ mensagem: 'Um produto do carrinho foi removido. Atualize o cardápio.' });
    res.status(201).json(order);
  });

  app.patch('/pedidos/:id/pagar', requireSession, (req, res) => {
    const owner = req.session.usuario_id;
    db.prepare("UPDATE pedidos SET status = 'pago' WHERE id = ? AND usuario_id = ? AND status = 'pendente'")
      .run(req.params.id, owner);
    const order = findOrder.get(req.params.id, owner);
    if (!order) return res.status(404).json({ mensagem: 'Pedido não encontrado.' });
    res.json(withItems(order));
  });
}

module.exports = orderRoutes;
