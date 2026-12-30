import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openDb } from '../server/db.js';
import { createConfig } from '../server/config.js';
import { createApp } from '../server/app.js';
import { mergeResults, apa, clean, cleanDoi, SOURCES } from '../server/sources.js';
import { groundAnswer } from '../server/research.js';
import { normalizeQuestions, gradeExam, mastery } from '../server/exams.js';
import { detectType } from '../server/documents.js';

const abs = 'Resumen suficientemente largo para respaldar una afirmación. '.repeat(4);
const work = (o) => ({ title: 'Sleep and memory', authors: [{ name: 'Ana Ruiz' }], year: 2020, venue: 'Revista', doi: '10.1/a', url: 'https://x.org/a', abstract: abs, citations: 3, ...o });

test('fusiona duplicados, prefiere autores estructurados y descarta retractados', () => {
  const r = mergeResults([
    { source: 'OpenAlex', works: [work({}), work({ title: 'RETRACTED: falso', doi: '10.1/r' }), work({ title: 'Sin resumen', doi: '10.1/s', abstract: '' })] },
    { source: 'Crossref', works: [work({ authors: [{ name: 'Ana Ruiz', family: 'Ruiz', given: 'Ana' }], volume: '3' })] },
  ]);
  assert.equal(r.length, 1);
  assert.deepEqual(r[0].foundIn, ['OpenAlex', 'Crossref']);
  assert.equal(r[0].url, 'https://doi.org/10.1/a');
  assert.equal(apa(r[0]), 'Ruiz, A. (2020). Sleep and memory. Revista, 3. https://doi.org/10.1/a');
});

test('descarta publicaciones ajenas a la búsqueda', () => {
  const r = mergeResults([{ source: 'DOAJ', works: [work({ title: 'Teenagers in face of war', doi: '10.1/w' }), work({ title: 'Sueño y memoria en jóvenes', doi: '10.1/m' })] }], { queries: ['sueno memoria adolescentes'] });
  assert.deepEqual(r.map((x) => x.doi), ['10.1/m']);
});

test('ninguna cita ni enlace inventado sobrevive', () => {
  const s = [1, 2, 3].map((i) => work({ doi: `10.1/${i}`, url: `https://doi.org/10.1/${i}` }));
  const g = groundAnswer('Uno [3]. Dos [1, 9]. Falsa [42]. Ver https://falso.com/x y 10.9999/falso [liga](https://malo.com) Rango [1-2].', s);
  assert.equal(g.answer.replace(/\s+/g, ' '), 'Uno [1]. Dos [2]. Falsa. Ver y liga Rango [2][3].');
  assert.deepEqual(g.cited.map((x) => x.doi), ['10.1/3', '10.1/1', '10.1/2']);
  assert.equal(g.removed, 5);
});

test('limpia texto y DOI', () => {
  assert.equal(clean('<jats:p>A &amp; B&#233;</jats:p>'), 'A & Bé');
  assert.equal(cleanDoi('https://doi.org/10.1/ABC'), '10.1/abc');
});

test('interpreta la respuesta de OpenAlex y arXiv', async () => {
  const fetchFn = async (u) => String(u).includes('openalex')
    ? Response.json({ results: [{ title: 'T', authorships: [{ author: { display_name: 'A B' } }], publication_year: 2021, doi: 'https://doi.org/10.2/Z', abstract_inverted_index: { mundo: [1], hola: [0] } }] })
    : new Response('<feed><entry><id>http://arxiv.org/abs/1</id><title>X</title><author><name>C D</name></author><published>2022-01-02T00:00:00Z</published><summary>S</summary></entry></feed>');
  const [o] = await SOURCES.OpenAlex('x', { fetchFn }); assert.equal(o.abstract, 'hola mundo'); assert.equal(o.doi, '10.2/z');
  const [a] = await SOURCES.arXiv('dark matter', { fetchFn }); assert.equal(a.year, 2022); assert.equal(a.url, 'https://arxiv.org/abs/1');
});

const mc = (o) => ({ tipo: 'opcion_multiple', tema: 'Álgebra', enunciado: '2+2', solucion: '4', opciones: ['3', '4'], indice_correcto: 1, criterios: '', ...o });
test('descarta preguntas inválidas', () => {
  const q = normalizeQuestions([mc(), mc({ indice_correcto: 7 }), mc({ opciones: ['4', '4'] }), mc({ tipo: 'verdadero_falso', opciones: [], indice_correcto: 0 })]);
  assert.equal(q.length, 2); assert.deepEqual(q[1].opciones, ['Verdadero', 'Falso']);
});
test('califica cerradas sin depender de la IA y limita el puntaje de las abiertas', async () => {
  const qs = [mc(), mc({ tema: 'Geometría' }), mc({ tipo: 'abierta', opciones: [], indice_correcto: -1 })];
  let calls = 0;
  const ai = { json: async () => { calls++; return { evaluaciones: [{ numero: 2, puntaje: 100, explicacion: 'error' }, { numero: 3, puntaje: 250, explicacion: 'bien' }], consejo: 'c' }; } };
  const r = await gradeExam(ai, qs, [1, 0, 'cuatro'], 'preparatoria');
  assert.deepEqual(r.detail.map((d) => d.puntaje), [100, 0, 100]); assert.equal(r.score, 6.7); assert.equal(r.topics[0].tema, 'Geometría');
  await gradeExam(ai, [mc()], [1]); assert.equal(calls, 1);
  await assert.rejects(gradeExam({ json: async () => ({ evaluaciones: [], consejo: '' }) }, [qs[2]], ['x']), /incompleta/);
});
test('el dominio usa las respuestas recientes', () => {
  const m = mastery([{ subject_id: 1, detail: Array(6).fill({ tema: 'X', puntaje: 100 }) }, { subject_id: 1, detail: [{ tema: 'x', puntaje: 0 }] }]);
  assert.equal(m[0].dominio, 100); assert.equal(m[0].total, 7); assert.equal(m[0].reforzar, false);
});
test('detecta el tipo real del archivo', () => {
  assert.equal(detectType(Buffer.from('%PDF-1.7'), 'a.txt'), 'application/pdf');
  assert.equal(detectType(Buffer.from('MZ\0\0'), 'a.pdf'), null);
});

test('API: sesiones, aislamiento entre estudiantes, tutor y examen', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lum-'));
  const db = openDb(path.join(dir, 'x.db')), config = { ...createConfig(dir), apiKey: () => 'k' };
  const seen = [];
  const ai = {
    checkKey: async () => {},
    stream: async (r, on) => { seen.push(r); on('Hola '); on('mundo'); return 'Hola mundo'; },
    json: async (r) => /Clasifica/.test(r.system) ? { titulo: 'Saludo', materia: 'Física', tema: 'Ondas' } : { titulo: 'Examen', preguntas: [mc(), mc(), mc()] },
  };
  const server = createApp({ db, ai, config }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  t.after(() => { server.close(); server.closeAllConnections(); db.close(); fs.rmSync(dir, { recursive: true }); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (m, u, body, cookie, headers = {}) => { const r = await fetch(base + '/api' + u, { method: m, body: body && JSON.stringify(body), headers: { 'Content-Type': 'application/json', ...(cookie && { cookie }), ...headers } }); const txt = await r.text(); return { status: r.status, txt, data: txt.startsWith('{') || txt.startsWith('[') ? JSON.parse(txt) : null, cookie: r.headers.get('set-cookie') }; };
  assert.equal((await call('GET', '/chats')).status, 401);
  assert.equal((await call('POST', '/register', { username: 'ana', name: 'Ana', password: 'corta' })).status, 400);
  const reg = await call('POST', '/register', { username: 'ana', name: 'Ana', password: 'contraseña1' });
  assert.match(reg.cookie, /HttpOnly; SameSite=Strict/);
  const ana = reg.cookie.split(';')[0], beto = (await call('POST', '/register', { username: 'beto', name: 'Beto', password: 'contraseña2' })).cookie.split(';')[0];
  assert.equal((await call('POST', '/login', { username: 'ana', password: 'mala' })).status, 401);
  assert.equal((await call('POST', '/subjects', { name: 'X' }, ana, { origin: 'https://malo.com' })).status, 403);
  const sid = (await call('POST', '/subjects', { name: 'Física' }, ana)).data.id;
  const up = await fetch(`${base}/api/documents?name=apuntes.txt`, { method: 'POST', body: 'Las ondas transportan energía', headers: { cookie: ana } });
  const did = (await up.json()).id;
  const tut = await call('POST', '/tutor', { message: 'hola', subject_id: sid, document_id: did }, ana);
  assert.match(tut.txt, /event: done/);
  assert.equal(seen[0].messages[0].content[0].source.data, 'Las ondas transportan energía');
  const chat = (await call('GET', '/chats', null, ana)).data[0];
  assert.equal(chat.title, 'Saludo');
  await call('POST', '/tutor', { message: 'otra', chat_id: chat.id }, ana);
  assert.equal(seen[1].messages.length, 3);
  for (const u of [`/chats/${chat.id}`, `/documents/${did}`]) assert.equal((await call('GET', u, null, beto)).status, 404);
  const eid = (await call('POST', '/exams', { subject_id: sid, count: 3 }, ana)).data.id;
  const exam = await call('GET', `/exams/${eid}`, null, ana);
  assert.doesNotMatch(exam.txt, /indice_correcto|solucion/);
  assert.equal((await call('GET', `/exams/${eid}`, null, beto)).status, 404);
  assert.equal((await call('POST', `/exams/${eid}/submit`, { answers: [1, 1, 1] }, ana)).status, 200);
  assert.equal((await call('POST', `/exams/${eid}/submit`, { answers: [1, 1, 1] }, ana)).status, 409);
  const p = (await call('GET', '/progress', null, ana)).data;
  assert.equal(p.exams[0].score, 10); assert.ok(p.topics.some((x) => x.name === 'Ondas'));
  assert.equal((await call('DELETE', '/me', { confirm: 'ana' }, ana)).status, 200);
  assert.equal((await call('GET', '/chats', null, ana)).status, 401);
  assert.equal(fs.readdirSync(path.join(dir, 'uploads')).length, 0);
});
