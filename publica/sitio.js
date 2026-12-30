// Lo propio de la versión pública: entrar con correo, 10 minutos de prueba, Pro, límites y administración.
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createAuth, hashPassword, verifyPassword } from '../server/auth.js';
import { UserError } from '../server/errors.js';
import { LEVELS } from '../server/prompts.js';
import { createPayments, validSignature } from './pagos.js';
import { createPlay } from './google.js';
import { privacy, terms, erase } from './legal.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), UI = path.join(HERE, '..', 'claude');
const sha = (t) => crypto.createHash('sha256').update(t).digest('hex');
const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 120;

export async function createSite({ db, s, fetchFn, now = Date.now }) {
  db.run(`CREATE TABLE IF NOT EXISTS members(user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, trial_start INTEGER NOT NULL, has_pass INTEGER NOT NULL DEFAULT 0, accepted_at INTEGER)`);
  db.run(`CREATE TABLE IF NOT EXISTS trials(email_hash TEXT PRIMARY KEY, start INTEGER NOT NULL, net TEXT NOT NULL)`);
  db.run(`CREATE TABLE IF NOT EXISTS usage(user_id INTEGER NOT NULL, day TEXT NOT NULL, trial INTEGER NOT NULL, usd REAL NOT NULL, calls INTEGER NOT NULL, PRIMARY KEY(user_id,day,trial))`);
  db.run(`CREATE TABLE IF NOT EXISTS resets(token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL)`);
  db.run(`CREATE TABLE IF NOT EXISTS keep(k TEXT PRIMARY KEY, v TEXT NOT NULL)`);
  db.run('INSERT OR IGNORE INTO keep VALUES(?,?)', 'pepper', crypto.randomBytes(32).toString('hex'));
  // Correos de cuentas borradas y redes se guardan solo como huella, para no repetir la prueba gratis.
  const pepper = db.get(`SELECT v FROM keep WHERE k='pepper'`).v, mark = (v) => crypto.createHmac('sha256', pepper).update(v).digest('hex');

  db.run(`CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, reason TEXT NOT NULL, text TEXT NOT NULL, at INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0)`);
  const auth = createAuth(db, { secure: s.https }), pay = createPayments({ db, s, fetchFn, now });
  // Identifica a quien compra ante Google sin darle el correo.
  const tag = (uid) => mark(`play:${uid}`).slice(0, 40), play = createPlay({ db, s, pay, tag, fetchFn, now });
  const member = (id) => db.get('SELECT * FROM members WHERE user_id=?', id);
  const isAdmin = (u) => u.username.toLowerCase() === s.admin;
  const today = () => new Date(now()).toISOString().slice(0, 10);
  let aiError = null;

  // La cuenta de administración la crea el servidor con la clave de sus variables: nadie más puede registrar ese correo.
  let boss = db.get('SELECT * FROM users WHERE username=?', s.admin);
  if (!boss) { db.run('INSERT INTO users(username,name,pass_hash,created_at) VALUES(?,?,?,?)', s.admin, 'Administración', await hashPassword(s.adminPass), now()); boss = db.get('SELECT * FROM users WHERE username=?', s.admin); }
  else if (!boss.pass_hash || !await verifyPassword(s.adminPass, boss.pass_hash)) { db.run('UPDATE users SET pass_hash=? WHERE id=?', await hashPassword(s.adminPass), boss.id); db.run('DELETE FROM sessions WHERE user_id=?', boss.id); }
  db.run('INSERT INTO members VALUES(?,?,1,?) ON CONFLICT(user_id) DO UPDATE SET has_pass=1', boss.id, now(), now());

  const hits = new Map();
  const limit = (key, max, ms, msg = 'Demasiados intentos. Espera unos minutos.') => {
    if (hits.size > 20000) for (const [k, v] of hits) if (v.end < now()) hits.delete(k);
    const h = hits.get(key); if (!h || h.end < now()) hits.set(key, { n: 1, end: now() + ms }); else if (++h.n > max) throw new UserError(msg, 429);
  };
  const net = (req) => { const ip = req.ip ?? ''; return mark(ip.includes(':') && !ip.includes('.') ? ip.split(':').slice(0, 4).join(':') : ip.replace('::ffff:', '')); };

  const plan = (u) => {
    const m = member(u.id), until = pay.until(u.id), admin = isAdmin(u), left = Math.max(0, m.trial_start + s.trial - now());
    return { admin, start: m.trial_start, until, left, active: admin || until > now() || left > 0, paying: admin || until > now(), hasPass: Boolean(m.has_pass) };
  };
  const me = (u) => ({ user: { id: String(u.id), name: u.name, level: u.level, email: u.username }, plan: { ...plan(u), waiting: pay.waiting(u.id), tag: tag(u.id) } });
  const about = () => ({ price: s.price, months: s.months, trial: s.trial, payable: pay.ready(), play: play.ready() ? play.sku : null, contact: s.contact, now: now() });
  const trialSpent = () => db.get('SELECT COALESCE(SUM(usd),0) t FROM usage WHERE day=? AND trial=1', today()).t;
  const person = (b) => {
    const name = String(b.name ?? '').trim();
    if (!name || name.length > 60) throw new UserError('Escribe tu nombre (máximo 60 caracteres).');
    if (!Object.hasOwn(LEVELS, b.level ?? '')) throw new UserError('Elige qué estudias.');
    return { name, level: b.level };
  };
  const password = (v) => { v = String(v ?? ''); if (v.length < 8 || v.length > 200) throw new UserError('La contraseña debe tener al menos 8 caracteres.'); return v; };
  const setPassword = async (uid, pw, res) => { db.run('UPDATE users SET pass_hash=? WHERE id=?', await hashPassword(pw), uid); db.run('UPDATE members SET has_pass=1 WHERE user_id=?', uid); db.run('DELETE FROM sessions WHERE user_id=?', uid); db.run('DELETE FROM resets WHERE user_id=?', uid); auth.start(res, uid); };
  const busy = new Map();

  return {
    auth, pay, play,
    /** Tarea de cada hora: pagos pendientes y reembolsos de Google Play. */
    async tick() { if (play.ready()) { await play.pending(); await play.refunds(); } },
    onUsage: (uid, usd) => { const u = db.get('SELECT id,username FROM users WHERE id=?', uid); if (!u) return; const trial = plan(u).paying ? 0 : 1; db.run('INSERT INTO usage VALUES(?,?,?,?,1) ON CONFLICT(user_id,day,trial) DO UPDATE SET usd=usd+excluded.usd, calls=calls+1', uid, today(), trial, usd); },
    aiDown: (m) => { aiError = { at: now(), message: String(m).slice(0, 300) }; },
    hostOk: (req) => req.headers.host === s.host,

    setup(app) {
      app.set('trust proxy', 1);
      app.get('/salud', (_q, res) => { db.get('SELECT 1'); res.type('text').send('ok'); });
      if (s.https) app.use((req, res, next) => { res.set('Strict-Transport-Security', 'max-age=31536000'); if (!req.secure) return res.redirect(308, s.url + req.originalUrl); next(); });
    },
    statics(app, express) {
      // La interfaz es la misma de claude/; aquí solo cambian las piezas que hablan con este servidor.
      const lib = fs.readFileSync(path.join(UI, 'js/lib.js'), 'utf8').replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/katex@[^/]+\/dist\/katex\.mjs/, '/vendor/katex.mjs');
      app.get('/js/lib.js', (_q, res) => res.type('text/javascript').set('Cache-Control', 'no-cache').send(lib));
      app.get('/privacidad', (_q, res) => res.type('html').send(privacy(s)));
      app.get('/terminos', (_q, res) => res.type('html').send(terms(s)));
      app.get('/eliminar-cuenta', (_q, res) => res.type('html').send(erase(s)));
      // Demuestra a Android que la app y este sitio son del mismo dueño: sin esto se vería la barra del navegador.
      app.get('/.well-known/assetlinks.json', (_q, res) => res.json(s.play.prints.length ? [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: s.play.pkg, sha256_cert_fingerprints: s.play.prints } }] : []));
      const opts = { setHeaders: (res, f) => res.set('Cache-Control', /\/vendor\//.test(f) ? 'public, max-age=604800' : 'no-cache') };
      app.use(express.static(path.join(HERE, 'web'), opts));
      for (const d of ['js', 'img', 'vendor']) app.use(`/${d}`, express.static(path.join(UI, d), opts));
      app.get('/base.css', (_q, res) => res.sendFile(path.join(UI, 'styles.css'), { headers: { 'Cache-Control': 'no-cache' } }));
    },

    /** Rutas sin sesión. */
    open(api, json) {
      api.get('/me', (req, res) => { const u = auth.user(req); res.json({ ...(u ? me(u) : { user: null, plan: null }), site: about() }); });
      api.post('/entrar', json, (req, res) => {
        const b = req.body ?? {}, now_ = auth.user(req);
        if (now_) { const p = person(b); db.run('UPDATE users SET name=?,level=? WHERE id=?', p.name, p.level, now_.id); return res.json({ ok: true }); }
        const email = String(b.email ?? '').trim().toLowerCase();
        if (!validEmail(email)) throw new UserError('Escribe un correo válido, por ejemplo nombre@correo.com.');
        const from = net(req); limit(`entrar:${from}`, 60, 10 * 60_000);
        const old = db.get('SELECT id FROM users WHERE username=?', email);
        if (old) throw member(old.id).has_pass ? new UserError('Ese correo ya tiene cuenta. Entra con tu contraseña.', 409, 'login') : new UserError(`Ese correo ya se registró, pero su cuenta no tiene contraseña. Ábrela en el dispositivo donde empezaste o escribe a ${s.contact} para recuperarla.`, 409);
        const p = person(b);
        if (b.accept !== true) throw new UserError('Para entrar necesitas aceptar los términos y el aviso de privacidad.');
        const used = db.get('SELECT start FROM trials WHERE email_hash=?', mark(email));
        if (!used && db.get('SELECT COUNT(*) n FROM trials WHERE net=? AND start>?', from, now() - 864e5).n >= s.trialsPerIp) throw new UserError('Desde esta red ya se usaron muchas pruebas gratis hoy. Inténtalo mañana o desde otra conexión.', 429);
        const start = used?.start ?? now(); if (!used) db.run('INSERT INTO trials VALUES(?,?,?)', mark(email), start, from);
        const id = Number(db.run('INSERT INTO users(username,name,pass_hash,level,created_at) VALUES(?,?,?,?,?)', email, p.name, '', p.level, now()).lastInsertRowid);
        db.run('INSERT INTO members VALUES(?,?,0,?)', id, start, now());
        auth.start(res, id); res.json({ ok: true });
      });
      api.post('/login', json, async (req, res) => {
        limit(`login:${net(req)}`, 60, 10 * 60_000);
        const u = db.get('SELECT pass_hash FROM users WHERE username=?', String(req.body?.email ?? '').trim());
        if (u && !u.pass_hash) throw new UserError('Correo o contraseña incorrectos.', 401);
        try { await auth.login({ username: req.body?.email, password: req.body?.password }, res); } catch (e) { if (e.status === 401) e.message = 'Correo o contraseña incorrectos.'; throw e; }
        res.json({ ok: true });
      });
      api.post('/clave/restablecer', json, async (req, res) => {
        limit(`reset:${net(req)}`, 20, 10 * 60_000);
        const pw = password(req.body?.password), r = db.get('SELECT * FROM resets WHERE token_hash=? AND expires_at>?', sha(String(req.body?.token ?? '')), now());
        if (!r) throw new UserError('Ese enlace ya se usó o venció. Pide otro.');
        db.run('DELETE FROM resets WHERE token_hash=?', r.token_hash);
        await setPassword(r.user_id, pw, res); res.json({ ok: true });
      });
      api.post('/avisos/mercadopago', json, async (req, res) => {
        const id = req.query['data.id'] ?? req.body?.data?.id;
        if (!validSignature({ signature: req.headers['x-signature'], requestId: req.headers['x-request-id'], dataId: req.query['data.id'], secret: s.mpSecret })) return res.status(401).json({ error: 'Firma no válida.' });
        if ((req.query.type ?? req.body?.type) === 'payment' && id) await pay.fromNotice(id);
        res.json({ ok: true });
      });
    },

    /** Rutas con sesión. */
    member(api, json) {
      api.post('/clave', json, async (req, res) => {
        if (isAdmin(req.user)) throw new UserError('Tu contraseña se cambia en las variables del servidor (LUMENNK_ADMIN_CLAVE).');
        limit(`clave:${req.user.id}`, 10, 10 * 60_000);
        const pw = password(req.body?.password);
        if (member(req.user.id).has_pass && !await verifyPassword(String(req.body?.current ?? ''), db.get('SELECT pass_hash FROM users WHERE id=?', req.user.id).pass_hash)) throw new UserError('Tu contraseña actual no es correcta.');
        await setPassword(req.user.id, pw, res); res.json({ ok: true });
      });
      api.post('/pagar', json, async (req, res) => {
        if (!pay.ready()) throw new UserError('El pago todavía no está disponible. Vuelve pronto.', 503);
        if (!member(req.user.id).has_pass) throw new UserError('Crea una contraseña antes de pagar: con ella entras desde cualquier dispositivo.', 409, 'clave');
        limit(`pagar:${req.user.id}`, 10, 60 * 60_000);
        res.json({ url: await pay.checkout(req.user) });
      });
      api.post('/pago/revisar', async (req, res) => {
        limit(`revisar:${req.user.id}`, 40, 10 * 60_000);
        if (pay.ready()) await pay.sync(req.user.id);
        if (play.ready()) await play.pending(req.user.id);
        res.json(me(req.user));
      });

      api.post('/play/comprar', json, async (req, res) => {
        if (!play.ready()) throw new UserError('El pago con Google Play todavía no está disponible.', 503);
        limit(`play:${req.user.id}`, 40, 10 * 60_000);
        const state = await play.confirm(req.user.id, req.body?.token);
        res.json({ ...me(req.user), state });
      });
      api.post('/reportes', json, (req, res) => {
        limit(`reporte:${req.user.id}`, 20, 864e5, 'Ya enviaste muchos reportes hoy. Gracias, los revisaremos.');
        const { kind, reason, text } = req.body ?? {}, REASONS = ['ofensivo', 'peligroso', 'incorrecto', 'otro'];
        if (!REASONS.includes(reason) || !String(text ?? '').trim()) throw new UserError('Elige un motivo para enviar el reporte.');
        db.run('INSERT INTO reports(user_id,kind,reason,text,at) VALUES(?,?,?,?,?)', req.user.id, String(kind ?? '').slice(0, 30), reason, String(text).slice(0, 6000), now());
        res.json({ ok: true });
      });

      const boss = (req, _res, next) => { if (!isAdmin(req.user)) throw new UserError('Esta sección es solo para quien administra Lumennk.', 403); next(); };
      const target = (req) => { const u = db.get('SELECT id,username,name FROM users WHERE id=?', Number(req.params.id) || 0); if (!u) throw new UserError('No encontré esa cuenta.', 404); return u; };
      api.get('/admin', boss, (req, res) => {
        const month = today().slice(0, 7), q = `%${String(req.query.q ?? '').trim().slice(0, 100).replace(/[%_\\]/g, '\\$&')}%`;
        const rows = db.all(`SELECT u.id,u.username,u.name FROM users u WHERE u.id<>? AND (u.username LIKE ? ESCAPE '\\' OR u.name LIKE ? ESCAPE '\\') ORDER BY u.id DESC LIMIT 200`, req.user.id, q, q);
        res.json({
          ready: { ai: Boolean(process.env.ANTHROPIC_API_KEY), pay: pay.ready(), play: play.ready(), playError: play.error(), error: aiError },
          reports: db.all('SELECT r.id,r.kind,r.reason,r.text,r.at,u.username email FROM reports r JOIN users u ON u.id=r.user_id WHERE r.done=0 ORDER BY r.id DESC LIMIT 50'),
          totals: {
            accounts: db.get('SELECT COUNT(*) n FROM users').n - 1,
            pro: db.all(`SELECT DISTINCT user_id id FROM payments WHERE status='approved' AND voided=0 AND user_id IS NOT NULL`).filter((x) => pay.until(x.id) > now()).length,
            income: db.all(`SELECT amount,at FROM payments WHERE status='approved'`).filter((p) => new Date(p.at).toISOString().startsWith(month)).reduce((t, p) => t + p.amount, 0),
            ai: db.get('SELECT COALESCE(SUM(usd),0) t FROM usage WHERE day LIKE ?', `${month}%`).t, trialToday: trialSpent(), trialBudget: s.trialBudget,
          },
          accounts: rows.map((u) => ({ id: u.id, email: u.username, name: u.name, ...plan(u), paid: db.get(`SELECT COALESCE(SUM(amount),0) t FROM payments WHERE user_id=? AND status='approved'`, u.id).t, usd: db.get('SELECT COALESCE(SUM(usd),0) t FROM usage WHERE user_id=?', u.id).t })),
        });
      });
      api.post('/admin/:id/pro', boss, (req, res) => { pay.grant(target(req).id); res.json({ ok: true }); });
      api.delete('/admin/:id/pro', boss, (req, res) => { pay.revoke(target(req).id); res.json({ ok: true }); });
      api.post('/admin/reportes/:id', boss, (req, res) => { db.run('UPDATE reports SET done=1 WHERE id=?', Number(req.params.id) || 0); res.json({ ok: true }); });
      api.post('/admin/:id/enlace', boss, (req, res) => {
        const u = target(req), token = crypto.randomBytes(24).toString('hex');
        if (isAdmin(u)) throw new UserError('Esa cuenta no usa enlaces.');
        db.run('DELETE FROM resets WHERE user_id=?', u.id); db.run('INSERT INTO resets VALUES(?,?,?)', sha(token), u.id, now() + 864e5);
        res.json({ url: `${s.url}/#clave-${token}` });
      });
    },

    /** Al eliminar una cuenta, su gasto de IA se conserva sin dueño para que el tope diario siga contando. */
    leaving(u) {
      if (isAdmin(u)) throw new UserError('La cuenta de administración no se puede eliminar desde aquí.');
      db.run('UPDATE usage SET user_id=? WHERE user_id=?', -crypto.randomInt(1, 2 ** 47), u.id);
    },

    /** Se llama antes de cada acción con IA. Lo decide el servidor: cambiar el reloj del navegador no sirve. */
    gate(req, res) {
      const u = req.user, p = plan(u);
      if (!p.active) throw new UserError('Terminaron tus 10 minutos gratis. Todo lo que hiciste sigue guardado; con Pro puedes continuar.', 402, 'plan');
      if (!p.paying && trialSpent() >= s.trialBudget) throw new UserError('Las pruebas gratis de hoy se agotaron. Vuelve mañana o activa Pro para estudiar ahora.', 429, 'plan');
      if ((busy.get(u.id) ?? 0) >= 2) throw new UserError('Ya hay dos respuestas en curso. Espera a que termine una.', 429);
      limit(`ia:${u.id}`, 40, 5 * 60_000, 'Vas muy rápido. Espera un par de minutos para continuar.'); // freno contra robots, no contra personas
      busy.set(u.id, (busy.get(u.id) ?? 0) + 1);
      res.once('close', () => { const n = busy.get(u.id) - 1; n > 0 ? busy.set(u.id, n) : busy.delete(u.id); });
    },
    upload(req) {
      const p = plan(req.user), max = (p.paying ? 300 : 40) * 1024 * 1024;
      if (!p.active) throw new UserError('Terminaron tus 10 minutos gratis. Con Pro puedes subir más documentos.', 402, 'plan');
      if (db.get('SELECT COALESCE(SUM(size),0) t FROM documents WHERE user_id=?', req.user.id).t + req.body.length > max) throw new UserError('Se llenó tu espacio de documentos. Elimina los que ya no uses.', 413);
    },
  };
}
