// Lumennk English: contenido, corrector y archivo final.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { construye } from '../english/construir.mjs';

const base = new URL('../english/', import.meta.url);
const lee = (f) => readFileSync(new URL(f, base), 'utf8');
const nodo = () => ({ textContent: '', dataset: {}, classList: { toggle() {}, remove() {}, add() {} } });
const textos = Object.fromEntries(['a1', 'a2', 'b1', 'b2', 'c1', 'extra'].map((c) => ['#c-' + c, lee(`src/contenido/${c}.txt`)]));
const document = { querySelector: (s) => ({ ...nodo(), textContent: textos[s] || '' }), querySelectorAll: () => [], documentElement: nodo() };
const js = ['01-util', '02-contenido', '03-arte', '04-estado', '05-audio', '06-corrector', '07-ejercicios'].map((f) => lee(`src/js/${f}.js`)).join('\n');
const A = vm.runInNewContext(`const ICONOS=${lee('src/iconos.json')};${js};leeContenido();E.p=perfilNuevo('Prueba');
({UNIDADES,EXTRA,DIC,NIVELES,PARTES,TIPOS,E,ICONOS,compara,formas,revisaTexto,cuentaPal,busca,ejerciciosDe,examenUnidad,examenNivel,examenGeneral,exValido,repasoDe,sinSonido,puntua,sanea,perfilNuevo,repasa,LOGROS,nivelDe})`, { document, window: {}, navigator: {}, matchMedia: () => ({ matches: false }), console, setTimeout, clearTimeout });
const { UNIDADES, EXTRA, DIC } = A;
const llano = (x) => JSON.parse(JSON.stringify(x));

test('english: hay 40 unidades completas repartidas en cinco niveles', () => {
  assert.equal(UNIDADES.length, 40);
  for (const n of A.NIVELES) assert.equal(UNIDADES.filter((u) => u.nivel === n.id).length, 8, n.id);
  for (const u of UNIDADES) {
    assert.equal(u.v.length, 14, `${u.id} vocabulario`); assert.ok(A.ICONOS[u.icono], `${u.id} icono ${u.icono}`);
    for (const w of u.v) assert.ok(w.en && w.es && w.fes && w.f.m && ['n', 'v', 'adj', 'adv', 'prep', 'conj', 'pron', 'int', 'phr', 'art'].includes(w.cl), `${u.id}: ${w.en}`);
    assert.equal(new Set(u.v.map((w) => w.en.toLowerCase())).size, 14, `${u.id} palabras repetidas`);
    assert.ok(u.q.length >= 8, `${u.id} preguntas`); assert.ok(u.s.length >= 8, `${u.id} frases`);
    for (const q of [...u.q, ...u.r.q]) { assert.ok(q.op.length >= 2 && q.exp, `${u.id}: ${q.q}`); assert.equal(new Set(q.op).size, q.op.length, `${u.id} opciones repetidas: ${q.q}`); }
    assert.ok(u.g.bloques.length >= 3 && u.g.errores.length >= 2, `${u.id} gramática`); assert.ok(u.g.errores.every((e) => e.mal && e.bien && e.por), `${u.id} errores`);
    for (const b of u.g.bloques.filter((b) => b.k === 't')) assert.ok(b.filas.every((f) => f.length === b.cab.length), `${u.id} tabla`);
    assert.ok(u.r.parrafos.length && u.r.q.length >= 3, `${u.id} lectura`);
    const t = u.d.pasos.filter((p) => p.op.length); assert.ok(t.length >= 3, `${u.id} diálogo`);
    for (const p of t) { assert.equal(p.op.filter((o) => o.ok).length, 1, `${u.id}: ${p.en}`); assert.ok(p.op[0].ok && p.op.length >= 2 && p.op.every((o) => o.nota), `${u.id}: ${p.en}`); }
  }
});
test('english: cada texto modelo cumple su propia consigna y el revisor no le marca errores', () => {
  for (const u of UNIDADES) {
    assert.ok(A.cuentaPal(u.w.modelo) >= u.w.min, `${u.id}: modelo corto (${A.cuentaPal(u.w.modelo)}/${u.w.min})`);
    for (const r of u.w.req) assert.match(u.w.modelo.replace(/’/g, "'"), new RegExp(r.re, 'i'), `${u.id}: ${r.t}`);
    assert.deepEqual(llano(A.revisaTexto(u.w.modelo)).map((x) => x.t + ': ' + x.por), [], u.id);
  }
});
test('english: el revisor no marca las frases correctas del curso', () => {
  const mal = [];
  for (const u of UNIDADES) for (const t of [...u.s.map((s) => s.en), ...u.r.parrafos, ...u.d.pasos.flatMap((p) => [p.en, ...p.op.filter((o) => o.ok).map((o) => o.en)]), ...u.v.map((w) => w.f.todo)]) for (const r of A.revisaTexto(t)) if (r.tipo === 'error') mal.push(`${u.id} «${r.t}» en: ${t.slice(0, 90)}`);
  assert.deepEqual(mal, []);
});
test('english: los ejercicios se generan bien y su solución siempre es aceptada', () => {
  const ver = (ex, d) => {
    assert.ok(A.TIPOS[ex.t], d); if (!A.puntua(ex)) return;
    assert.ok(A.exValido(llano(ex)), `${d}: ${JSON.stringify(ex)}`);
    if (ex.t === 'mc') { assert.ok(ex.op.every(Boolean) && new Set(ex.op).size === ex.op.length, `${d}: ${JSON.stringify(ex.op)}`); assert.ok(A.TIPOS.mc.corrige(ex, 0).ok); assert.ok(!A.TIPOS.mc.corrige(ex, 1).ok); }
    if (['banco', 'escribe', 'dicta'].includes(ex.t)) for (const s of [ex.en, ...(ex.alt || [])]) assert.ok(A.TIPOS[ex.t].corrige(ex, s).ok, `${d}: ${s}`);
    if (ex.t === 'banco') { const f = ex.fichas.map((x) => x.toLowerCase()); for (const w of ex.en.replace(/[.,!?;:"“”]/g, ' ').toLowerCase().split(/\s+/).filter(Boolean)) assert.ok(f.includes(w), `${d}: falta «${w}»`); }
  };
  for (const u of UNIDADES) { for (const p of A.PARTES) for (const ex of A.ejerciciosDe(u, p.k)) { ver(ex, `${u.id}:${p.k}`); const s = A.puntua(ex) && A.sinSonido(ex); if (s) ver(s, `${u.id}:${p.k} sin sonido`); } const e = A.examenUnidad(u); assert.ok(e.length >= 14, u.id); e.forEach((x) => ver(x, u.id + ':ex')); }
  for (const n of A.NIVELES) { const e = A.examenNivel(n.id); assert.equal(e.length, 28 + UNIDADES.filter(() => 0).length + e.filter((x) => x.ti === 'lee').length); e.forEach((x) => ver(x, n.id)); }
  const g = A.examenGeneral(); assert.equal(g.length, 50); g.forEach((x) => ver(x, 'general'));
  for (const k of DIC.keys()) for (let i = 0; i < 2; i++) ver(A.repasoDe(k, i), 'repaso ' + k);
});
test('english: la corrección acepta equivalencias y rechaza errores reales', () => {
  const ok = (a, b) => assert.ok(A.compara(a, [b]).ok, `${a} = ${b}`), no = (a, b) => assert.ok(!A.compara(a, [b]).ok, `${a} ≠ ${b}`);
  ok("I am not tired", "I'm not tired."); ok("she isn't here", 'She is not here.'); ok('He has gone', "He's gone."); ok('I have 3 cats', 'I have three cats.'); ok('my favorite colour', 'My favourite color'); ok('I like bananna', 'I like banana.');
  no('She work here', 'She works here.'); no('I go yesterday', 'I went yesterday.'); no('I am teacher', 'I am a teacher.'); no('', 'Hello'); no('They walk', 'They walked.');
});
test('english: el revisor detecta los calcos más comunes', () => {
  for (const t of ['I have 20 years.', 'She have a dog.', "He don't like it.", 'I am agree.', 'I can to swim.', 'People is nice.', 'I have many informations.', "I didn't went.", 'I arrived to London.', 'It depends of you.', 'He is married with Ana.', 'This is more easier.', 'I enjoy to read.', 'I born in Lima.', 'I go in Monday.', 'I have two brother.', 'i like it.', 'Is very important.', 'I listen music.']) assert.ok(A.revisaTexto(t).length, t);
});
test('english: recursos adicionales coherentes', () => {
  assert.equal(EXTRA.nivel.length, 40); for (const n of A.NIVELES) assert.ok(EXTRA.nivel.filter((q) => q[0] === n.id).length >= 5);
  for (const q of EXTRA.nivel) { const o = q[2].split(';'); assert.ok(o.length >= 3 && new Set(o).size === o.length, q[1]); assert.ok(UNIDADES.some((u) => u.id === q[3]), q.join()); }
  assert.ok(EXTRA.verbos.every((v) => v.length === 4) && EXTRA.verbos.length >= 80); assert.ok(EXTRA.falsos.every((v) => v.length === 5)); assert.ok(EXTRA.pares.every((v) => v.length === 5)); assert.ok(EXTRA.sonidos.every((v) => v.length === 3)); assert.ok(EXTRA.dic.every((v) => v.length === 3 && v[2]));
  assert.ok(DIC.size > 1000, String(DIC.size)); assert.equal(A.busca('went').en, 'go'); assert.equal(A.busca('studies').en, 'study'); assert.equal(A.busca("doesn't").en, 'do');
});
test('english: una copia dañada o manipulada no entra sin sanear', () => {
  assert.throws(() => A.sanea({ xp: 5 })); assert.throws(() => A.sanea(null));
  const p = A.sanea({ nombre: '<img src=x onerror=alert(1)>', id: '__proto__', xp: -4, perlas: 'mil', nivel: 'Z9', racha: { n: 1e99 }, err: [{ k: 'a', ex: { t: 'mc' } }, 3], avatar: 'dorado', cfg: { tema: 'x' }, lec: { '__proto__': { n: 1 } } });
  assert.equal(p.xp, 0); assert.equal(p.perlas, 0); assert.equal(p.nivel, 'A1'); assert.equal(p.err.length, 0); assert.equal(p.avatar, 'coral'); assert.equal(p.cfg.tema, 'auto'); assert.ok(p.nombre.length <= 24);
  const a = A.perfilNuevo('Ana'); a.xp = 320; a.lec['a1-1:v1'] = { n: 1, ac: 90, f: 1 }; a.pal["ice cream"] = { c: 2, v: 20000, ok: 2, no: 0 }; a.textos['a1-1'] = 'Hi'; a.cont.record = 9; const b = A.sanea(llano(a));
  for (const k of ['id', 'xp', 'lec', 'pal', 'textos', 'cont', 'dias', 'cfg']) assert.deepEqual(llano(b[k]), llano(a[k]), k);
});
test('english: index.html está al día, es autónomo y no usa IA', () => {
  const h = lee('index.html'); assert.ok(h === construye(), 'Ejecuta: node english/construir.mjs');
  const urls = [...h.matchAll(/https?:\/\/[^\s"'<>)]+/g)].map((m) => m[0]).filter((u) => !u.startsWith('http://www.w3.org/')); assert.deepEqual(urls, []);
  const codigo = h.slice(h.lastIndexOf('<script>')); for (const x of ['fetch(', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'importScripts', 'import(']) assert.ok(!codigo.includes(x), x);
  assert.ok(!/openai|anthropic|claude|gpt|gemini/i.test(codigo)); assert.ok(!/\(\?<[!=]/.test(codigo), 'Safari antiguo no admite lookbehind');
});
