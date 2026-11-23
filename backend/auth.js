const { randomBytes, scrypt, timingSafeEqual, createHash } = require('node:crypto');
const { promisify } = require('node:util');
const db = require('./database');

const deriveKey = promisify(scrypt);
const sessionDuration = 24 * 60 * 60 * 1000;

db.exec(`
  CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY, nome TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
    salt TEXT NOT NULL, hash TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessoes (
    token_hash TEXT PRIMARY KEY, usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
    expira_em INTEGER NOT NULL
  );
`);

const hashToken = token => createHash('sha256').update(token).digest('hex');

function startSession({ id, nome, email }) {
  const token = randomBytes(32).toString('hex');
  db.prepare('DELETE FROM sessoes WHERE expira_em <= ?').run(Date.now());
  db.prepare('INSERT INTO sessoes VALUES (?, ?, ?)').run(hashToken(token), id, Date.now() + sessionDuration);
  return { usuario: { id, nome, email }, token };
}

function requireSession(req, res, next) {
  const token = req.get('Authorization')?.match(/^Bearer ([a-f\d]{64})$/i)?.[1];
  const session = token && db.prepare(
    'SELECT usuario_id, token_hash FROM sessoes WHERE token_hash = ? AND expira_em > ?'
  ).get(hashToken(token), Date.now());

  if (!session) return res.status(401).json({ mensagem: 'Entre na sua conta para continuar.' });
  req.session = session;
  next();
}

function authRoutes(app) {
  app.post('/cadastro', async (req, res, next) => {
    try {
      const { nome, email, senha } = req.body ?? {};
      const address = typeof email === 'string' ? email.trim().toLowerCase() : '';
      if (typeof nome !== 'string' || !nome.trim() || nome.trim().length > 80 ||
          address.length > 254 || !/^\S+@[^\s@]+\.[^\s@]+$/.test(address) ||
          typeof senha !== 'string' || senha.length < 6 || senha.length > 128) {
        return res.status(400).json({ mensagem: 'Informe nome, e-mail válido e uma senha de 6 a 128 caracteres.' });
      }
      const salt = randomBytes(16).toString('hex');
      const hash = (await deriveKey(senha, salt, 64)).toString('hex');
      const result = db.prepare('INSERT INTO usuarios (nome, email, salt, hash) VALUES (?, ?, ?, ?) ON CONFLICT(email) DO NOTHING')
        .run(nome.trim(), address, salt, hash);
      if (!result.changes) return res.status(409).json({ mensagem: 'Já existe uma conta com esse e-mail.' });
      res.status(201).json(startSession({ id: result.lastInsertRowid, nome: nome.trim(), email: address }));
    } catch (error) {
      next(error);
    }
  });

  app.post('/login', async (req, res, next) => {
    try {
      const { email, senha } = req.body ?? {};
      const user = typeof email === 'string' && db.prepare('SELECT * FROM usuarios WHERE email = ?')
        .get(email.trim().toLowerCase());
      if (user && typeof senha === 'string' && senha.length <= 128) {
        const hash = await deriveKey(senha, user.salt, 64);
        if (timingSafeEqual(hash, Buffer.from(user.hash, 'hex'))) return res.json(startSession(user));
      }
      res.status(401).json({ mensagem: 'E-mail ou senha incorretos.' });
    } catch (error) {
      next(error);
    }
  });

  app.post('/logout', requireSession, (req, res) => {
    db.prepare('DELETE FROM sessoes WHERE token_hash = ?').run(req.session.token_hash);
    res.sendStatus(204);
  });
}

module.exports = { authRoutes, requireSession };
