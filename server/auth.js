import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { UserError } from './errors.js';

const scrypt = promisify(crypto.scrypt);
const DAYS = 30;
const COOKIE = 'lumennk_sesion';
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const OPTS = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  return `${salt.toString('hex')}:${(await scrypt(pw, salt, 64, OPTS)).toString('hex')}`;
}
export async function verifyPassword(pw, stored) {
  const [salt, hash] = stored.split(':').map((h) => Buffer.from(h, 'hex'));
  return crypto.timingSafeEqual(hash, await scrypt(pw, salt, 64, OPTS));
}
const readCookie = (req) => (req.headers.cookie ?? '').split(/;\s*/).find((c) => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);

export function createAuth(db, { secure = false } = {}) {
  const fails = new Map();
  const DUMMY = hashPassword(crypto.randomBytes(16).toString('hex'));
  const start = (res, userId) => {
    const token = crypto.randomBytes(32).toString('base64url');
    db.run('DELETE FROM sessions WHERE expires_at < ?', Date.now());
    db.run('INSERT INTO sessions VALUES(?,?,?)', sha(token), userId, Date.now() + DAYS * 864e5);
    res.cookie(COOKIE, token, { httpOnly: true, secure, sameSite: 'strict', maxAge: DAYS * 864e5, path: '/' });
  };
  return {
    start,
    async register({ username, name, password }, res) {
      username = String(username ?? '').trim(); name = String(name ?? '').trim(); password = String(password ?? '');
      if (!/^[\p{L}\p{N}._@-]{3,60}$/u.test(username)) throw new UserError('El usuario debe tener de 3 a 60 letras, números o puntos, sin espacios.');
      if (!name || name.length > 60) throw new UserError('Escribe tu nombre (máximo 60 caracteres).');
      if (password.length < 8 || password.length > 200) throw new UserError('La contraseña debe tener al menos 8 caracteres.');
      if (db.get('SELECT 1 FROM users WHERE username=?', username)) throw new UserError('Ese usuario ya existe. Entra con tu contraseña o elige otro.', 409);
      const { lastInsertRowid } = db.run('INSERT INTO users(username,name,pass_hash,created_at) VALUES(?,?,?,?)', username, name, await hashPassword(password), Date.now());
      start(res, lastInsertRowid);
    },
    async login({ username, password }, res) {
      const key = String(username ?? '').trim().toLowerCase();
      const f = fails.get(key);
      if (f && f.n >= 6 && Date.now() - f.at < 10 * 60e3) throw new UserError('Demasiados intentos. Espera 10 minutos.', 429);
      const user = db.get('SELECT * FROM users WHERE username=?', key);
      const ok = await verifyPassword(String(password ?? ''), user?.pass_hash ?? await DUMMY);
      if (!user || !ok) {
        fails.set(key, { n: (f && Date.now() - f.at < 10 * 60e3 ? f.n : 0) + 1, at: Date.now() });
        throw new UserError('Usuario o contraseña incorrectos.', 401);
      }
      fails.delete(key);
      start(res, user.id);
    },
    logout(req, res) {
      const t = readCookie(req);
      if (t) db.run('DELETE FROM sessions WHERE token_hash=?', sha(t));
      res.clearCookie(COOKIE, { path: '/', httpOnly: true, secure, sameSite: 'strict' });
    },
    user(req) {
      const t = readCookie(req);
      return t ? db.get('SELECT u.id,u.username,u.name,u.level FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?', sha(t), Date.now()) : undefined;
    },
  };
}
