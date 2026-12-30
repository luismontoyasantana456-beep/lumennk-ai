import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { openDb } from '../server/db.js';
import { costOf } from '../server/ai.js';
import { createApp } from '../server/app.js';
import { readSettings, siteConfig } from '../publica/ajustes.js';
import { createSite } from '../publica/sitio.js';
import { addMonths, validSignature } from '../publica/pagos.js';

const SECRET = 'secreto-de-avisos', MIN = 60_000;
const sign = (id, rid, ts = '1742505638683') => `ts=${ts},v1=${crypto.createHmac('sha256', SECRET).update(`id:${id};request-id:${rid};ts:${ts};`).digest('hex')}`;

async function setup(t, env = {}, gp = null) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumpub-')), clock = { t: Date.parse('2026-12-31T12:00:00Z') };
  const probe = http.createServer().listen(0, '127.0.0.1'); await new Promise((r) => probe.once('listening', r)); const { port } = probe.address(); await new Promise((r) => probe.close(r));
  const { s, problems } = readSettings({ LUMENNK_URL: `http://127.0.0.1:${port}`, LUMENNK_ADMIN_CORREO: 'jefe@example.com', LUMENNK_ADMIN_CLAVE: 'clave-larga-de-admin', MP_ACCESS_TOKEN: 'tok', MP_WEBHOOK_SECRET: SECRET, LUMENNK_DATA: dir, ...env });
  assert.deepEqual(problems, []);
  const mp = { payments: new Map(), prefs: [], down: false };
  const fetchFn = async (u, init) => {
    if (gp && !String(u).includes('mercadopago')) return gp(new URL(u), init);
    u = new URL(u); assert.equal(u.host, 'api.mercadopago.com'); assert.equal(init.headers.Authorization, 'Bearer tok');
    if (mp.down) throw new Error('caído');
    if (u.pathname === '/checkout/preferences') { const b = JSON.parse(init.body); mp.prefs.push(b); return Response.json({ id: 'p', init_point: 'https://www.mercadopago.com.mx/checkout/v1/redirect?pref_id=p' }); }
    if (u.pathname === '/v1/payments/search') return Response.json({ results: [...mp.payments.values()].filter((p) => p.external_reference === u.searchParams.get('external_reference')) });
    const p = mp.payments.get(u.pathname.split('/').pop()); return p ? Response.json(p) : Response.json({ message: 'not found' }, { status: 404 });
  };
  const db = openDb(path.join(dir, 'x.db')), site = await createSite({ db, s, fetchFn, now: () => clock.t }), config = { ...siteConfig(s), apiKey: () => 'k' };
  const hold = { p: null }, build = (uid) => ({ for: build, stream: async (r, on) => { on('Hola'); if (hold.p) await hold.p; site.onUsage(uid, 0.5); return 'Hola'; }, json: async () => { site.onUsage(uid, 0.01); return { titulo: 'T', materia: 'M', tema: '' }; } });
  const server = createApp({ db, ai: build(null), config, site }).listen(port, '127.0.0.1'); await new Promise((r) => server.once('listening', r));
  t.after(() => { server.close(); server.closeAllConnections(); db.close(); fs.rmSync(dir, { recursive: true }); });
  const call = async (m, u, body, cookie, headers = {}) => { const r = await fetch(s.url + u, { method: m, redirect: 'manual', body: body && JSON.stringify(body), headers: { 'Content-Type': 'application/json', ...(cookie && { cookie }), ...headers } }), txt = await r.text(); let data = null; try { data = JSON.parse(txt); } catch { /* texto */ } return { status: r.status, txt, data, headers: r.headers, cookie: r.headers.get('set-cookie')?.split(';')[0] }; };
  const enter = async (email, extra) => call('POST', '/api/entrar', { email, name: 'Ana', level: 'preparatoria', accept: true, ...extra });
  const notice = (id, h) => call('POST', `/api/avisos/mercadopago?data.id=${id}&type=payment`, { type: 'payment', data: { id } }, null, h ?? { 'x-request-id': 'r1', 'x-signature': sign(id, 'r1') });
  const pay = (id, o = {}) => mp.payments.set(id, { id, status: 'approved', currency_id: 'MXN', transaction_amount: 200, external_reference: mp.prefs.at(-1).external_reference, date_approved: new Date(clock.t).toISOString(), ...o });
  return { s, db, site, mp, clock, call, enter, notice, pay, hold, ask: (c) => call('POST', '/api/tutor', { message: 'hola' }, c), me: async (c) => (await call('GET', '/api/me', null, c)).data };
}

test('la configuración incompleta no arranca', () => {
  assert.equal(readSettings({}).problems.length, 3);
  assert.match(readSettings({ LUMENNK_URL: 'http://sitio.mx', LUMENNK_ADMIN_CORREO: 'a@b.mx', LUMENNK_ADMIN_CLAVE: 'corta', MP_ACCESS_TOKEN: 'x' }).problems.join(), /https.*12 caracteres.*MP_WEBHOOK_SECRET/);
});
test('suma meses sin saltarse fin de mes y calcula el gasto', () => {
  assert.equal(new Date(addMonths(Date.parse('2026-12-31T12:00:00Z'), 2)).toISOString(), '2027-02-28T12:00:00.000Z');
  assert.equal(costOf('claude-opus-5-6', { input_tokens: 1e6, output_tokens: 1e6 }), 24);
});
test('firma de avisos', () => {
  const ok = { signature: sign('123', 'r'), requestId: 'r', dataId: '123', secret: SECRET };
  assert.ok(validSignature(ok));
  for (const bad of [{ dataId: '124' }, { requestId: 'x' }, { secret: '' }, { secret: 'otro' }, { signature: 'ts=1,v1=zz' }, { signature: undefined }]) assert.ok(!validSignature({ ...ok, ...bad }));
});

test('entrar con correo, 10 minutos exactos y sin repetir la prueba', async (t) => {
  const x = await setup(t);
  for (const bad of [{ accept: false }, { name: '' }, { level: 'otro' }]) assert.equal((await x.enter('ana@example.com', bad)).status, 400);
  assert.equal((await x.enter('nada')).status, 400);
  const ana = (await x.enter('Ana@Example.com')).cookie;
  assert.equal((await x.me(ana)).plan.left, 10 * MIN);
  assert.match((await x.ask(ana)).txt, /event: done/);
  x.clock.t += 10 * MIN - 1; assert.match((await x.ask(ana)).txt, /event: done/);
  x.clock.t += 1;
  assert.match((await x.ask(ana)).txt, /"code":"plan"/);
  assert.equal((await x.call('POST', '/api/exams', { topics: 'x' }, ana)).status, 402);
  assert.equal((await x.call('POST', '/api/documents?name=a.txt', { a: 1 }, ana)).status, 402);
  assert.match((await x.call('POST', '/api/research', { question: 'x' }, ana)).txt, /"code":"plan"/);
  assert.equal((await x.call('GET', '/api/chats', null, ana)).data.length, 2);
  assert.equal((await x.enter('ana@example.com')).status, 409);
  assert.equal((await x.call('POST', '/api/login', { email: 'ana@example.com', password: '' })).status, 401);
  assert.equal((await x.call('DELETE', '/api/me', { confirm: 'ana@example.com' }, ana)).status, 200);
  const again = (await x.enter('ana@example.com')).cookie;
  assert.equal((await x.me(again)).plan.active, false);
});

test('contraseñas: crear, entrar, cambiar y recuperar', async (t) => {
  const x = await setup(t), ana = (await x.enter('ana@example.com')).cookie;
  assert.equal((await x.call('POST', '/api/clave', { password: 'corta' }, ana)).status, 400);
  const c1 = (await x.call('POST', '/api/clave', { password: 'primera-clave' }, ana)).cookie;
  assert.equal((await x.call('GET', '/api/chats', null, ana)).status, 401, 'la sesión anterior se cierra');
  assert.equal((await x.enter('ana@example.com')).data.code, 'login');
  assert.equal((await x.call('POST', '/api/login', { email: 'ana@example.com', password: 'mala' })).status, 401);
  assert.equal((await x.call('POST', '/api/clave', { password: 'segunda-clave', current: 'mala' }, c1)).status, 400);
  const boss = (await x.call('POST', '/api/login', { email: 'jefe@example.com', password: 'clave-larga-de-admin' })).cookie;
  const id = (await x.me(c1)).user.id, url = (await x.call('POST', `/api/admin/${id}/enlace`, {}, boss)).data.url, token = url.split('#clave-')[1];
  assert.equal((await x.call('POST', '/api/clave/restablecer', { token: 'f'.repeat(48), password: 'tercera-clave' })).status, 400);
  assert.equal((await x.call('POST', '/api/clave/restablecer', { token, password: 'tercera-clave' })).status, 200);
  assert.equal((await x.call('POST', '/api/clave/restablecer', { token, password: 'cuarta-clave' })).status, 400);
  assert.equal((await x.call('POST', '/api/login', { email: 'ANA@example.com', password: 'tercera-clave' })).status, 200);
});

test('pago: solo Mercado Pago activa Pro; repetidos, montos y reembolsos', async (t) => {
  const x = await setup(t); let ana = (await x.enter('ana@example.com')).cookie;
  assert.equal((await x.call('POST', '/api/pagar', {}, ana)).data.code, 'clave');
  ana = (await x.call('POST', '/api/clave', { password: 'primera-clave' }, ana)).cookie;
  assert.match((await x.call('POST', '/api/pagar', {}, ana)).data.url, /^https:\/\/www\.mercadopago/);
  assert.equal(x.mp.prefs[0].items[0].unit_price, 200); assert.equal(x.mp.prefs[0].items[0].currency_id, 'MXN');
  const until = async () => (await x.me(ana)).plan.until, start = x.clock.t, two = addMonths(start, 2);
  x.pay('1', { transaction_amount: 1 }); assert.equal((await x.notice('1')).status, 200); assert.equal(await until(), 0, 'monto menor');
  x.pay('2', { currency_id: 'ARS' }); await x.notice('2'); assert.equal(await until(), 0, 'otra moneda');
  x.pay('3', { external_reference: 'ajena' }); await x.notice('3'); assert.equal(await until(), 0, 'otra orden');
  x.pay('4', { status: 'pending', date_approved: null }); await x.notice('4'); assert.equal((await x.me(ana)).plan.waiting, true); assert.equal(await until(), 0);
  x.pay('4');
  assert.equal((await x.notice('4', { 'x-request-id': 'r1', 'x-signature': 'ts=1,v1=' + 'a'.repeat(64) })).status, 401); assert.equal(await until(), 0, 'aviso falso');
  await Promise.all([x.notice('4'), x.notice('4'), x.notice('4')]); assert.equal(await until(), two, 'avisos repetidos cuentan una vez');
  x.clock.t += 60 * MIN; assert.match((await x.ask(ana)).txt, /event: done/);
  await x.call('POST', '/api/pagar', {}, ana); x.pay('5'); await x.call('POST', '/api/pago/revisar', {}, ana);
  assert.equal(await until(), addMonths(two, 2), 'sin aviso, se encuentra al revisar y se suma');
  x.pay('5', { status: 'refunded' }); await x.notice('5'); assert.equal(await until(), two, 'el reembolso quita solo ese pago');
  x.pay('5'); await x.notice('5'); assert.equal(await until(), two, 'un aviso viejo no lo revive');
  x.clock.t = two + 1; assert.match((await x.ask(ana)).txt, /"code":"plan"/);
  assert.equal((await x.notice('999')).status, 200, 'prueba de Mercado Pago con pago inexistente');
  x.mp.down = true; assert.equal((await x.notice('4')).status, 502, 'pide que lo reenvíen');
});

test('administración cerrada a estudiantes y correo del dueño reservado', async (t) => {
  const x = await setup(t), ana = (await x.enter('ana@example.com')).cookie, id = (await x.me(ana)).user.id;
  for (const [m, u] of [['GET', '/api/admin'], ['POST', `/api/admin/${id}/pro`], ['DELETE', `/api/admin/${id}/pro`], ['POST', `/api/admin/${id}/enlace`]]) { assert.equal((await x.call(m, u, m === 'GET' ? null : {}, ana)).status, 403); assert.equal((await x.call(m, u, m === 'GET' ? null : {})).status, 401); }
  assert.equal((await x.enter('jefe@example.com')).data.code, 'login');
  const boss = (await x.call('POST', '/api/login', { email: 'jefe@example.com', password: 'clave-larga-de-admin' })).cookie;
  await x.ask(ana); await x.call('POST', `/api/admin/${id}/pro`, {}, boss);
  const d = (await x.call('GET', '/api/admin?q=ana@', null, boss)).data;
  assert.equal(d.totals.pro, 1); assert.equal(d.totals.trialToday, 0.51); assert.equal(d.accounts[0].usd, 0.51); assert.equal(d.accounts.length, 1);
  await x.call('DELETE', `/api/admin/${id}/pro`, null, boss); assert.equal((await x.me(ana)).plan.until, 0);
  assert.equal((await x.call('GET', '/api/admin?q=%25', null, boss)).data.accounts.length, 0);
  x.clock.t += 99 * MIN; assert.match((await x.ask(boss)).txt, /event: done/);
  assert.equal((await x.call('DELETE', '/api/me', { confirm: 'jefe@example.com' }, boss)).status, 400);
});

test('frenos: gasto diario de pruebas, red repetida y peticiones simultáneas', async (t) => {
  const x = await setup(t, { LUMENNK_PRUEBAS_USD_DIA: '1', LUMENNK_PRUEBAS_POR_RED: '3' });
  const a = (await x.enter('a@example.com')).cookie, b = (await x.enter('b@example.com')).cookie; await x.enter('c@example.com');
  assert.equal((await x.enter('d@example.com')).status, 429);
  let free; x.hold.p = new Promise((r) => { free = r; });
  const two = [x.ask(b), x.ask(b)]; await new Promise((r) => setTimeout(r, 150)); assert.match((await x.ask(b)).txt, /dos respuestas/); free(); x.hold.p = null; await Promise.all(two);
  assert.match((await x.ask(a)).txt, /pruebas gratis de hoy/);
  x.site.pay.grant(Number((await x.me(a)).user.id)); assert.match((await x.ask(a)).txt, /event: done/, 'Pro no se frena');
});

test('programa real con https: dirección única, cookie segura y cierre limpio', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumhttps-')), port = 20000 + crypto.randomInt(20000);
  const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'publica/index.js'], { env: { PATH: process.env.PATH, PORT: port, LUMENNK_URL: 'https://lumennk.example/', LUMENNK_DATA: dir, LUMENNK_ADMIN_CORREO: 'jefe@example.com', LUMENNK_ADMIN_CLAVE: 'clave-larga-de-admin', LUMENNK_RESPONSABLE: '<b>Escuela</b>' } });
  t.after(() => { child.kill('SIGKILL'); fs.rmSync(dir, { recursive: true, force: true }); });
  await new Promise((r, no) => { child.stdout.once('data', r); child.once('exit', () => no(new Error('no arrancó'))); });
  const get = (method, url, headers = {}, body) => new Promise((ok, no) => { const q = http.request({ port, host: '127.0.0.1', method, path: url, headers: { host: 'lumennk.example', 'x-forwarded-proto': 'https', ...headers } }, (r) => { let b = ''; r.on('data', (d) => { b += d; }).on('end', () => ok({ status: r.statusCode, headers: r.headers, body: b })); }); q.on('error', no); q.end(body); });
  assert.equal((await get('GET', '/salud', { host: '10.0.0.1', 'x-forwarded-proto': 'http' })).body, 'ok');
  assert.equal((await get('GET', '/', { host: 'otro.example' })).status, 403);
  const plain = await get('GET', '/x', { 'x-forwarded-proto': 'http' }); assert.equal(plain.status, 308); assert.equal(plain.headers.location, 'https://lumennk.example/x');
  const home = await get('GET', '/'); assert.match(home.headers['strict-transport-security'], /max-age/); assert.match(home.headers['content-security-policy'], /script-src 'self'/);
  for (const u of ['/js/app.js', '/js/lib.js', '/base.css', '/vendor/katex.mjs', '/vendor/marked.js', '/manifest.webmanifest', '/terminos']) assert.equal((await get('GET', u)).status, 200, u);
  assert.match((await get('GET', '/privacidad')).body, /&lt;b&gt;Escuela/);
  for (const u of ['/lumennk.db', '/js/../../data/config.json', '/.env', '/js/%2e%2e/%2e%2e/package.json']) assert.ok([403, 404].includes((await get('GET', u)).status), u);
  const json = { 'content-type': 'application/json' }, body = JSON.stringify({ email: 'a@example.com', name: 'A', level: 'preparatoria', accept: true });
  assert.equal((await get('POST', '/api/entrar', { ...json, origin: 'https://malo.example' }, body)).status, 403);
  const inn = await get('POST', '/api/entrar', { ...json, origin: 'https://lumennk.example' }, body); assert.match(inn.headers['set-cookie'][0], /HttpOnly; Secure; SameSite=Strict/);
  assert.equal((await get('POST', '/api/pagar', { ...json, cookie: inn.headers['set-cookie'][0].split(';')[0] }, '{}')).status, 503, 'sin Mercado Pago no hay cobro');
  assert.equal((await get('POST', '/api/avisos/mercadopago?data.id=1&type=payment', json, '{}')).status, 401, 'sin clave de avisos nada entra');
  assert.equal((await get('POST', '/api/settings/key', json, '{"key":"x"}')).status, 401);
  child.kill('SIGTERM'); assert.equal(await new Promise((r) => child.once('exit', r)), 0);
});

test('Google Play: valida con Google, liga la compra a la cuenta, entrega y descuenta reembolsos', async (t) => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 }), G = { buys: new Map(), voided: [], consumed: [], failConsume: false, down: false, orders: {} };
  const account = JSON.stringify({ client_email: 'robot@x.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) });
  const gp = async (u, init) => {
    if (G.down) throw new Error('caído');
    if (u.host === 'oauth2.googleapis.com') { const [h, p, sig] = init.body.get('assertion').split('.'); assert.ok(crypto.verify('RSA-SHA256', Buffer.from(`${h}.${p}`), publicKey, Buffer.from(sig, 'base64url'))); return Response.json({ access_token: 'ya29', expires_in: 3600 }); }
    assert.equal(u.host, 'androidpublisher.googleapis.com'); assert.equal(init.headers.Authorization, 'Bearer ya29'); assert.ok(u.pathname.startsWith('/androidpublisher/v3/applications/com.lumennk.app/'));
    if (u.pathname.endsWith('/voidedpurchases')) return Response.json({ voidedPurchases: G.voided.map((purchaseToken) => ({ purchaseToken })) });
    const o = /orders\/(.+)$/.exec(u.pathname)?.[1]; if (o) return G.orders[o] ? Response.json({ total: G.orders[o] }) : Response.json({}, { status: 403 });
    const c = /products\/lumennk_pro_2_meses\/tokens\/(.+):consume$/.exec(u.pathname)?.[1];
    if (c) { if (G.failConsume) return Response.json({}, { status: 500 }); G.consumed.push(c); G.buys.get(c).productLineItem[0].productOfferDetails.consumptionState = 'CONSUMPTION_STATE_CONSUMED'; return new Response('', { status: 200 }); }
    const b = G.buys.get(u.pathname.split('/').pop()); return b ? Response.json(b) : Response.json({}, { status: 404 });
  };
  const HU = Array(32).fill('AB').join(':'), x = await setup(t, { LUMENNK_PLAY_CUENTA: account, LUMENNK_PLAY_HUELLAS: HU }, gp);
  const ana = (await x.enter('ana@example.com')).cookie, beto = (await x.enter('beto@example.com')).cookie, tag = (await x.me(ana)).plan.tag;
  assert.doesNotMatch(tag, /ana/); assert.notEqual(tag, (await x.me(beto)).plan.tag);
  const sell = (k, o = {}, state = 'PURCHASED') => G.buys.set(k, { orderId: `GPA.${k}`, obfuscatedExternalAccountId: tag, purchaseCompletionTime: new Date(x.clock.t).toISOString(), purchaseStateContext: { purchaseState: state }, productLineItem: [{ productId: 'lumennk_pro_2_meses', productOfferDetails: { quantity: 1, consumptionState: 'CONSUMPTION_STATE_YET_TO_BE_CONSUMED' } }], ...o });
  const buy = (c, token) => x.call('POST', '/api/play/comprar', { token }, c), until = async (c = ana) => (await x.me(c)).plan.until, two = addMonths(x.clock.t, 2);

  for (const bad of ['', 'corto', '../../orders/1', 'token-inventado']) assert.equal((await buy(ana, bad)).status, 400);
  sell('otro-producto', { productLineItem: [{ productId: 'monedas' }] }); assert.equal((await buy(ana, 'otro-producto')).status, 400);
  sell('token-cancelado', {}, 'CANCELLED'); await buy(ana, 'token-cancelado'); assert.equal(await until(), 0);
  sell('token-bueno-1'); G.orders['GPA.token-bueno-1'] = { currencyCode: 'MXN', units: '199', nanos: 5e8 };
  assert.equal((await buy(beto, 'token-bueno-1')).status, 409, 'otra cuenta no puede usar el comprobante'); assert.equal(await until(beto), 0);
  assert.equal((await buy(null, 'token-bueno-1')).status, 401);
  await Promise.all([buy(ana, 'token-bueno-1'), buy(ana, 'token-bueno-1')]); assert.equal(await until(), two); assert.ok(G.consumed.includes('token-bueno-1'));
  await buy(ana, 'token-bueno-1'); assert.equal(await until(), two, 'repetido no suma');
  assert.equal(x.db.get(`SELECT SUM(amount) t FROM payments WHERE status='approved'`).t, 199.5);

  G.failConsume = true; sell('token-bueno-2', { testPurchaseContext: { fopType: 'TEST' } }); assert.equal((await buy(ana, 'token-bueno-2')).status, 200); assert.equal(await until(), addMonths(two, 2));
  G.failConsume = false; await x.site.tick(); assert.ok(G.consumed.includes('token-bueno-2'), 'la entrega se reintenta'); assert.equal(await until(), addMonths(two, 2));
  G.voided = ['token-bueno-2']; await x.site.tick(); assert.equal(await until(), two, 'el reembolso descuenta');
  await buy(ana, 'token-bueno-2'); assert.equal(await until(), two, 'devuelta no revive');

  sell('token-efectivo', { obfuscatedExternalAccountId: (await x.me(beto)).plan.tag }, 'PENDING'); assert.equal((await buy(beto, 'token-efectivo')).data.state, 'PENDING');
  assert.equal((await x.me(beto)).plan.waiting, true); assert.equal(await until(beto), 0);
  G.buys.get('token-efectivo').purchaseStateContext.purchaseState = 'PURCHASED'; await x.site.tick(); assert.equal(await until(beto), two, 'el pago en efectivo se activa solo');

  await x.call('DELETE', '/api/me', { confirm: 'ana@example.com' }, ana); const nueva = (await x.enter('ana@example.com')).cookie;
  assert.equal((await buy(nueva, 'token-bueno-1')).status, 409, 'un comprobante usado no sirve en otra cuenta');
  G.down = true; assert.equal((await buy(beto, 'token-sin-red')).status, 502);

  const links = (await x.call('GET', '/.well-known/assetlinks.json')).data[0]; assert.deepEqual(links.target, { namespace: 'android_app', package_name: 'com.lumennk.app', sha256_cert_fingerprints: [HU] });
  assert.match((await x.call('GET', '/eliminar-cuenta')).txt, /Eliminar mi cuenta/);
});

test('reportes de respuestas y ajustes de Google Play mal escritos', async (t) => {
  const x = await setup(t), ana = (await x.enter('ana@example.com')).cookie, r = { kind: 'tutor', reason: 'ofensivo', text: 'respuesta mala' };
  assert.equal((await x.call('POST', '/api/reportes', r)).status, 401); assert.equal((await x.call('POST', '/api/reportes', { ...r, reason: 'x' }, ana)).status, 400);
  assert.equal((await x.call('POST', '/api/reportes', r, ana)).status, 200);
  assert.equal((await x.call('POST', '/api/play/comprar', { token: 'token-largo-1' }, ana)).status, 503);
  const boss = (await x.call('POST', '/api/login', { email: 'jefe@example.com', password: 'clave-larga-de-admin' })).cookie, list = async () => (await x.call('GET', '/api/admin', null, boss)).data.reports;
  assert.equal((await list())[0].text, 'respuesta mala'); assert.equal((await x.call('POST', '/api/admin/reportes/1', {}, ana)).status, 403);
  await x.call('POST', '/api/admin/reportes/1', {}, boss); assert.equal((await list()).length, 0);
  const env = { LUMENNK_URL: 'https://a.mx', LUMENNK_ADMIN_CORREO: 'a@b.mx', LUMENNK_ADMIN_CLAVE: 'clave-larga-de-admin' };
  assert.match(readSettings({ ...env, LUMENNK_PLAY_CUENTA: '{"a":1}', LUMENNK_PLAY_HUELLAS: 'AB:CD' }).problems.join(), /CUENTA.*HUELLAS/);
});
