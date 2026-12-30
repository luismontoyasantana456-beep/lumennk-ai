import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { createAuth } from './auth.js';
import { UserError, explain } from './errors.js';
import { LEVELS, tutorSystem, summarySystem } from './prompts.js';
import { runResearch } from './research.js';
import { TYPES, generateExam, gradeExam, publicQuestion, mastery } from './exams.js';
import { MAX_BYTES, saveDocument, documentBlock, removeFile } from './documents.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const Topic = z.object({ titulo: z.string(), materia: z.string(), tema: z.string() });

/** `site` agrega lo propio de la versión pública (cuentas por correo, planes, pagos); sin él, la app es la local. */
export function createApp({ db, ai: baseAI, config, fetchFn = fetch, site = null }) {
  const app = express();
  const auth = site?.auth ?? createAuth(db);
  const aiOf = (req) => baseAI.for?.(req.user.id) ?? baseAI;
  const uploads = path.join(config.dataDir, 'uploads');
  app.disable('x-powered-by');
  site?.setup(app);

  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy': `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'${site ? ' https://play.google.com' : ''}; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`,
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
    });
    // La app local solo atiende a esta computadora; la pública, solo a su propia dirección.
    if (!(site ? site.hostOk(req) : /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host ?? ''))) return res.status(403).send('Host no permitido');
    if (req.method !== 'GET' && req.headers.origin && new URL(req.headers.origin === 'null' ? 'http://x' : req.headers.origin).host !== req.headers.host) return res.status(403).json({ error: 'Origen no permitido.' });
    next();
  });

  const vendor = {
    'marked.js': 'marked/lib/marked.esm.js', 'purify.js': 'dompurify/dist/purify.es.mjs', 'katex.mjs': 'katex/dist/katex.mjs', 'katex.css': 'katex/dist/katex.min.css',
    'poppins-500.woff2': '@fontsource/poppins/files/poppins-latin-500-normal.woff2', 'poppins-600.woff2': '@fontsource/poppins/files/poppins-latin-600-normal.woff2',
    'atkinson-400.woff2': '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff2', 'atkinson-400i.woff2': '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-italic.woff2', 'atkinson-700.woff2': '@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2',
  };
  for (const [name, file] of Object.entries(vendor)) app.get(`/vendor/${name}`, (_q, res) => res.sendFile(path.join(ROOT, 'node_modules', file), { maxAge: '7d', ...(file.endsWith('.mjs') && { headers: { 'Content-Type': 'text/javascript' } }) }));
  app.use('/vendor/fonts', express.static(path.join(ROOT, 'node_modules/katex/dist/fonts'), { maxAge: '7d' }));
  if (site) site.statics(app, express); else app.use(express.static(path.join(ROOT, 'public')));

  const api = express.Router();
  app.use('/api', api);
  api.use((_q, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  const json = express.json({ limit: '1mb' });
  const text = (v, max, msg) => { const s = String(v ?? '').trim(); if (!s) throw new UserError(msg); if (s.length > max) throw new UserError(`El texto supera ${max.toLocaleString('es-MX')} caracteres.`); return s; };

  site?.open(api, json);
  if (!site) {
  const status = () => ({ aiReady: Boolean(config.apiKey()), keyFromEnv: config.keyFromEnv(), model: config.model });
  api.get('/me', (req, res) => res.json({ user: auth.user(req) ?? null, ...status() }));
  api.post('/register', json, async (req, res) => { await auth.register(req.body ?? {}, res); res.json({ ok: true }); });
  api.post('/login', json, async (req, res) => { await auth.login(req.body ?? {}, res); res.json({ ok: true }); });

  api.post('/settings/key', json, async (req, res) => {
    if (!auth.user(req)) throw new UserError('Inicia sesión para continuar.', 401, 'login');
    if (config.keyFromEnv()) throw new UserError('La clave está definida como variable de entorno. Cámbiala ahí.');
    const key = text(req.body?.key, 300, 'Pega tu clave de IA.');
    await baseAI.checkKey(key);
    config.saveApiKey(key);
    res.json(status());
  });
  }

  api.use((req, _res, next) => { req.user = auth.user(req); if (!req.user) throw new UserError('Inicia sesión para continuar.', 401, 'login'); next(); });
  api.post('/logout', (req, res) => { auth.logout(req, res); res.json({ ok: true }); });

  // ---------- utilidades ----------
  const own = (table, id, req) => {
    const row = db.get(`SELECT * FROM ${table} WHERE id=? AND user_id=?`, Number(id) || 0, req.user.id);
    if (!row) throw new UserError('No encontré ese elemento.', 404);
    return row;
  };
  const subjectId = (v, req) => v ? own('subjects', v, req).id : null;
  /** Antes de usar la IA: que haya clave y, en la versión pública, que el plan lo permita. */
  const needAI = (req, res) => {
    if (!config.apiKey()) throw new UserError(site ? 'La IA no está disponible en este momento. Inténtalo más tarde.' : 'Falta conectar la IA. Agrega tu clave en Ajustes.', 409, 'api_key');
    site?.gate(req, res);
  };
  site?.member(api, json);
  const touchTopic = (uid, sid, name) => {
    name = name?.trim().slice(0, 80); if (!name) return;
    const t = db.get('SELECT id FROM topics WHERE user_id=? AND subject_id IS ? AND name=?', uid, sid, name);
    if (t) db.run('UPDATE topics SET times=times+1,last_at=? WHERE id=?', Date.now(), t.id);
    else db.run('INSERT INTO topics(user_id,subject_id,name,last_at) VALUES(?,?,?,?)', uid, sid, name, Date.now());
  };
  const doneExams = (uid) => db.all('SELECT * FROM exams WHERE user_id=? AND submitted_at IS NOT NULL ORDER BY submitted_at DESC', uid).map((e) => ({ ...e, detail: JSON.parse(e.result).detail }));

  // Eventos en vivo (SSE). Si el navegador cierra la conexión, se cancela la llamada a la IA.
  const live = (fn) => async (req, res) => {
    const ctl = new AbortController();
    res.on('close', () => { if (!res.writableEnded) ctl.abort(); });
    const emit = (event, data) => {
      if (res.destroyed) return;
      if (!res.headersSent) res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' }).flushHeaders();
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };
    const ping = setInterval(() => { if (res.headersSent && !res.destroyed) res.write(': ping\n\n'); }, 15000);
    try { await fn(req, emit, ctl.signal); }
    catch (err) { if (!ctl.signal.aborted) { if (!(err instanceof UserError)) console.error('[ia]', err.name, err.status ?? '', err.message); const e = explain(err, site); emit('error', { message: e.message, code: e.code }); } }
    finally { clearInterval(ping); res.end(); }
  };

  // ---------- ajustes ----------
  api.patch('/me', json, (req, res) => {
    const level = req.body?.level;
    if (!Object.hasOwn(LEVELS, level ?? '')) throw new UserError('Nivel no válido.');
    db.run('UPDATE users SET level=? WHERE id=?', level, req.user.id);
    res.json({ ok: true });
  });
  /** Borra lo estudiado y conserva la cuenta. */
  api.delete('/study', async (req, res) => {
    for (const d of db.all('SELECT file FROM documents WHERE user_id=?', req.user.id)) await removeFile(uploads, d.file);
    for (const t of ['chats', 'researches', 'exams', 'documents', 'topics', 'subjects']) db.run(`DELETE FROM ${t} WHERE user_id=?`, req.user.id);
    res.json({ ok: true });
  });
  api.delete('/me', json, async (req, res) => {
    if (String(req.body?.confirm ?? '').trim().toLowerCase() !== req.user.username.toLowerCase()) throw new UserError('Escribe tu usuario para confirmar.');
    site?.leaving(req.user);
    for (const d of db.all('SELECT file FROM documents WHERE user_id=?', req.user.id)) await removeFile(uploads, d.file);
    auth.logout(req, res);
    db.run('DELETE FROM users WHERE id=?', req.user.id);
    res.json({ ok: true });
  });

  // ---------- materias ----------
  api.get('/subjects', (req, res) => res.json(db.all('SELECT id,name,exam_date FROM subjects WHERE user_id=? ORDER BY name', req.user.id)));
  const examDate = (v) => { if (!v) return null; if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new UserError('La fecha no es válida.'); return v; };
  api.post('/subjects', json, (req, res) => {
    const name = text(req.body?.name, 60, 'Escribe el nombre de la materia.');
    const date = examDate(req.body?.exam_date);
    if (db.get('SELECT 1 FROM subjects WHERE user_id=? AND name=?', req.user.id, name)) throw new UserError('Ya tienes esa materia.', 409);
    res.json({ id: db.run('INSERT INTO subjects(user_id,name,exam_date,created_at) VALUES(?,?,?,?)', req.user.id, name, date, Date.now()).lastInsertRowid });
  });
  api.patch('/subjects/:id', json, (req, res) => { db.run('UPDATE subjects SET exam_date=? WHERE id=?', examDate(req.body?.exam_date), own('subjects', req.params.id, req).id); res.json({ ok: true }); });
  api.delete('/subjects/:id', (req, res) => { db.run('DELETE FROM subjects WHERE id=?', own('subjects', req.params.id, req).id); res.json({ ok: true }); });

  // ---------- tutor ----------
  api.get('/chats', (req, res) => res.json(db.all('SELECT c.id,c.title,c.subject_id,c.document_id,c.updated_at,s.name subject FROM chats c LEFT JOIN subjects s ON s.id=c.subject_id WHERE c.user_id=? ORDER BY c.updated_at DESC LIMIT 200', req.user.id)));
  api.get('/chats/:id', (req, res) => {
    const c = own('chats', req.params.id, req);
    res.json({ ...c, document: c.document_id ? db.get('SELECT name FROM documents WHERE id=?', c.document_id)?.name : null, messages: db.all('SELECT role,content FROM messages WHERE chat_id=? ORDER BY id', c.id) });
  });
  api.delete('/chats/:id', (req, res) => { db.run('DELETE FROM chats WHERE id=?', own('chats', req.params.id, req).id); res.json({ ok: true }); });

  const busy = new Set();
  api.post('/tutor', json, live(async (req, emit, signal) => {
    needAI(req, req.res);
    const b = req.body ?? {};
    const content = text(b.message, 20000, 'Escribe tu pregunta.');
    let chat = b.chat_id ? own('chats', b.chat_id, req) : null;
    const isNew = !chat;
    if (isNew) {
      const sid = subjectId(b.subject_id, req), did = b.document_id ? own('documents', b.document_id, req).id : null;
      const { lastInsertRowid } = db.run('INSERT INTO chats(user_id,subject_id,document_id,title,updated_at) VALUES(?,?,?,?,?)', req.user.id, sid, did, content.slice(0, 60), Date.now());
      chat = own('chats', lastInsertRowid, req);
    }
    if (busy.has(chat.id)) throw new UserError('Espera a que termine la respuesta anterior.', 409);
    busy.add(chat.id);
    let reply = '', shown = '';
    try {
      const history = db.all('SELECT role,content FROM messages WHERE chat_id=? ORDER BY id', chat.id);
      const messages = [...history, { role: 'user', content }].map((m) => ({ role: m.role, content: m.content }));
      const doc = chat.document_id && db.get('SELECT * FROM documents WHERE id=?', chat.document_id);
      if (doc) messages[0].content = [await documentBlock(uploads, doc), { type: 'text', text: messages[0].content }];
      emit('chat', { id: chat.id });
      const subject = chat.subject_id && db.get('SELECT name FROM subjects WHERE id=?', chat.subject_id)?.name;
      const weak = mastery(doneExams(req.user.id)).filter((t) => t.reforzar && t.subject_id === chat.subject_id).slice(0, 6).map((t) => t.tema);
      const naming = isNew ? aiOf(req).json({
        effort: 'low', maxTokens: 4000,
        system: 'Clasifica el mensaje de un estudiante. "titulo": título de la conversación, máximo 6 palabras. "materia": asignatura escolar. "tema": tema concreto, de 2 a 5 palabras; cadena vacía si es un saludo o no trata de un tema de estudio. Responde en español.',
        messages: [{ role: 'user', content: `${doc ? `Documento: ${doc.name}\n` : ''}${content.slice(0, 2000)}` }],
      }, Topic).catch(() => null) : null;
      reply = await aiOf(req).stream({ system: tutorSystem({ name: req.user.name, level: req.user.level, subject, weak, hasDoc: Boolean(doc) }), messages }, (t) => { shown += t; emit('delta', { text: t }); }, signal);
      const info = await naming;
      if (info?.titulo) { db.run('UPDATE chats SET title=? WHERE id=?', info.titulo.slice(0, 80), chat.id); emit('title', { id: chat.id, title: info.titulo.slice(0, 80) }); }
      if (info?.tema) touchTopic(req.user.id, chat.subject_id, info.tema);
    } finally {
      busy.delete(chat.id);
      reply ||= shown;
      if (reply.trim()) {
        const now = Date.now();
        db.run('INSERT INTO messages(chat_id,role,content,created_at) VALUES(?,?,?,?)', chat.id, 'user', content, now);
        db.run('INSERT INTO messages(chat_id,role,content,created_at) VALUES(?,?,?,?)', chat.id, 'assistant', reply, now);
        db.run('UPDATE chats SET updated_at=? WHERE id=?', now, chat.id);
      } else if (isNew) db.run('DELETE FROM chats WHERE id=?', chat.id);
    }
    emit('done', { id: chat.id });
  }));

  // ---------- investigación ----------
  api.get('/research', (req, res) => res.json(db.all('SELECT id,question,subject_id,created_at FROM researches WHERE user_id=? ORDER BY id DESC LIMIT 200', req.user.id)));
  api.get('/research/:id', (req, res) => { const r = own('researches', req.params.id, req); res.json({ ...r, sources: JSON.parse(r.sources) }); });
  api.delete('/research/:id', (req, res) => { db.run('DELETE FROM researches WHERE id=?', own('researches', req.params.id, req).id); res.json({ ok: true }); });
  api.post('/research', json, live(async (req, emit, signal) => {
    needAI(req, req.res);
    const question = text(req.body?.question, 1000, 'Escribe qué quieres investigar.');
    const sid = subjectId(req.body?.subject_id, req);
    const from = Number(req.body?.from) || null;
    if (from && (from < 1900 || from > new Date().getFullYear())) throw new UserError('El año no es válido.');
    const out = await runResearch({ ai: aiOf(req), question, from, level: req.user.level, fetchFn, emit, signal });
    if (!out) return;
    const { lastInsertRowid: id } = db.run('INSERT INTO researches(user_id,subject_id,question,answer,sources,created_at) VALUES(?,?,?,?,?,?)', req.user.id, sid, question, out.answer, JSON.stringify(out.sources), Date.now());
    emit('done', { id, question, ...out });
  }));

  // ---------- documentos ----------
  const docCols = 'd.id,d.name,d.mime,d.size,d.subject_id,d.created_at,d.summary IS NOT NULL has_summary';
  api.get('/documents', (req, res) => res.json(db.all(`SELECT ${docCols} FROM documents d WHERE user_id=? ORDER BY id DESC`, req.user.id)));
  api.get('/documents/:id', (req, res) => { const { file, ...d } = own('documents', req.params.id, req); res.json(d); });
  api.post('/documents', express.raw({ type: () => true, limit: MAX_BYTES }), async (req, res) => {
    let name; try { name = decodeURIComponent(req.query.name ?? ''); } catch { name = String(req.query.name); }
    name = path.basename(name.replace(/[\x00-\x1f\\]/g, '')).slice(0, 150) || 'documento';
    const sid = subjectId(req.query.subject_id, req);
    site?.upload(req);
    const f = await saveDocument(uploads, req.body, name);
    res.json({ id: db.run('INSERT INTO documents(user_id,subject_id,name,mime,size,file,created_at) VALUES(?,?,?,?,?,?,?)', req.user.id, sid, name, f.mime, f.size, f.file, Date.now()).lastInsertRowid });
  });
  api.delete('/documents/:id', async (req, res) => { const d = own('documents', req.params.id, req); db.run('DELETE FROM documents WHERE id=?', d.id); await removeFile(uploads, d.file); res.json({ ok: true }); });
  api.post('/documents/:id/summary', live(async (req, emit, signal) => {
    needAI(req, req.res);
    const d = own('documents', req.params.id, req);
    emit('step', { text: 'Leyendo el documento' });
    const summary = await aiOf(req).stream({ system: summarySystem(req.user.level), messages: [{ role: 'user', content: [await documentBlock(uploads, d), { type: 'text', text: 'Prepara el resumen de estudio de este documento.' }] }] }, (t) => emit('delta', { text: t }), signal);
    if (signal.aborted) return;
    db.run('UPDATE documents SET summary=? WHERE id=?', summary, d.id);
    emit('done', { summary });
  }));

  // ---------- exámenes ----------
  api.get('/exams', (req, res) => res.json(db.all('SELECT id,title,subject_id,score,created_at,submitted_at,json_array_length(questions) total FROM exams WHERE user_id=? ORDER BY id DESC LIMIT 200', req.user.id)));
  api.get('/exams/:id', (req, res) => {
    const e = own('exams', req.params.id, req);
    res.json({ id: e.id, title: e.title, subject_id: e.subject_id, minutes: e.minutes, created_at: e.created_at, submitted_at: e.submitted_at, score: e.score, questions: JSON.parse(e.questions).map(publicQuestion), answers: e.answers && JSON.parse(e.answers), result: e.result && JSON.parse(e.result) });
  });
  api.delete('/exams/:id', (req, res) => { db.run('DELETE FROM exams WHERE id=?', own('exams', req.params.id, req).id); res.json({ ok: true }); });
  api.post('/exams', json, async (req, res) => {
    needAI(req, req.res);
    const b = req.body ?? {};
    const sid = subjectId(b.subject_id, req);
    const doc = b.document_id ? own('documents', b.document_id, req) : null;
    const topics = String(b.topics ?? '').trim().slice(0, 1000);
    if (!sid && !doc && !topics) throw new UserError('Elige una materia, escribe los temas o selecciona un documento.');
    const count = Math.min(20, Math.max(3, Math.round(Number(b.count)) || 10));
    const type = Object.hasOwn(TYPES, b.type ?? '') ? b.type : 'mixto';
    const minutes = Number(b.minutes) > 0 ? Math.min(180, Math.round(Number(b.minutes))) : null;
    const subject = sid && db.get('SELECT name FROM subjects WHERE id=?', sid).name;
    const knownTopics = mastery(doneExams(req.user.id)).filter((t) => t.subject_id === sid).map((t) => t.tema).slice(0, 30);
    const e = await generateExam(aiOf(req), { subject, topics, count, type, level: req.user.level, knownTopics, docBlock: doc && await documentBlock(uploads, doc) });
    res.json({ id: db.run('INSERT INTO exams(user_id,subject_id,title,questions,minutes,created_at) VALUES(?,?,?,?,?,?)', req.user.id, sid ?? doc?.subject_id ?? null, e.title, JSON.stringify(e.questions), minutes, Date.now()).lastInsertRowid });
  });
  const grading = new Set();
  api.post('/exams/:id/submit', json, async (req, res) => {
    const e = own('exams', req.params.id, req);
    if (e.submitted_at) throw new UserError('Este simulacro ya fue calificado.', 409);
    if (grading.has(e.id)) throw new UserError('Este simulacro se está calificando.', 409);
    const questions = JSON.parse(e.questions);
    const given = Array.isArray(req.body?.answers) ? req.body.answers : [];
    const answers = questions.map((q, i) => q.tipo === 'abierta' ? (typeof given[i] === 'string' ? given[i].slice(0, 5000) : null) : (Number.isInteger(given[i]) && q.opciones[given[i]] !== undefined ? given[i] : null));
    grading.add(e.id);
    try {
      const r = await gradeExam(aiOf(req), questions, answers, req.user.level);
      db.run('UPDATE exams SET answers=?,result=?,score=?,submitted_at=? WHERE id=?', JSON.stringify(answers), JSON.stringify(r), r.score, Date.now(), e.id);
      for (const t of r.topics) touchTopic(req.user.id, e.subject_id, t.tema);
      res.json({ ok: true });
    } finally { grading.delete(e.id); }
  });

  // ---------- progreso ----------
  api.get('/progress', (req, res) => {
    const exams = doneExams(req.user.id);
    const n = (t) => db.get(`SELECT COUNT(*) n FROM ${t} WHERE user_id=?`, req.user.id).n;
    res.json({
      mastery: mastery(exams),
      topics: db.all('SELECT name,subject_id,times,last_at FROM topics WHERE user_id=? ORDER BY last_at DESC LIMIT 100', req.user.id),
      exams: exams.map((e) => ({ id: e.id, title: e.title, subject_id: e.subject_id, score: e.score, submitted_at: e.submitted_at })),
      counts: { chats: n('chats'), research: n('researches'), documents: n('documents') },
    });
  });

  api.use((_q, res) => res.status(404).json({ error: 'No existe esa ruta.' }));
  app.use((err, _req, res, _next) => {
    const e = explain(err, site);
    if (e.status >= 500 && !(err instanceof UserError)) console.error('[error]', err.name, err.message);
    if (res.headersSent) return res.end();
    res.status(e.status).json({ error: e.message, code: e.code });
  });
  return app;
}
