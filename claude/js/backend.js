// Acciones de la aplicación: reúne la IA, las bases académicas y los datos guardados.
import { ai, fetchPages, use, UserError } from './ai.js';
import * as store from './store.js';
import { LEVELS, tutorSystem, summarySystem } from './prompts.js';
import { runResearch } from './research.js';
import { TYPES, generateExam, gradeExam, mastery, publicQuestion } from './exams.js';
import { readFile } from './documents.js';
import { requirePlan } from './plan.js';

export const aiReady = async () => Boolean(await use('sample'));
export const persistent = store.persistent;
const newest = (rows, k = 'created_at') => rows.sort((a, b) => b[k] - a[k]);
const need = async (kind, id) => await store.get(kind, id) ?? (() => { throw new UserError('Eso ya no existe. Puede que lo hayas eliminado.'); })();
const text = (v, max, msg) => { const s = String(v ?? '').trim(); if (!s) throw new UserError(msg); if (s.length > max) throw new UserError(`El texto supera ${max.toLocaleString('es-MX')} caracteres.`); return s; };
const docText = async (id) => id ? (await store.get('textos', id))?.text ?? null : null;
const doneExams = async () => newest((await store.list('examenes')).filter((e) => e.submitted_at), 'submitted_at').map((e) => ({ ...e, detail: e.result.detail }));
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
async function touchTopic(sid, name) {
  name = String(name ?? '').trim().slice(0, 80); const id = `${sid ?? 'x'}.${slug(name) || 'tema'}`; if (!name) return;
  const t = await store.get('temas', id);
  await store.put('temas', id, { name: t?.name ?? name, subject_id: sid ?? null, times: (t?.times ?? 0) + 1, last_at: Date.now() });
}

/* perfil y materias */
export const profile = async () => ({ name: '', level: 'preparatoria', ...await store.get('perfil', 'yo') });
export async function saveProfile(p) { if (!Object.hasOwn(LEVELS, p.level)) throw new UserError('Nivel no válido.'); await store.put('perfil', 'yo', { name: String(p.name ?? '').trim().slice(0, 60), level: p.level }); }
export const subjects = async () => (await store.list('materias')).sort((a, b) => a.name.localeCompare(b.name, 'es'));
export async function addSubject({ name, exam_date }) {
  name = text(name, 60, 'Escribe el nombre de la materia.');
  if ((await subjects()).some((s) => s.name.toLowerCase() === name.toLowerCase())) throw new UserError('Ya tienes esa materia.');
  await store.put('materias', store.newId(), { name, exam_date: exam_date || null, created_at: Date.now() });
}
export const setExamDate = async (id, exam_date) => store.put('materias', id, { ...await need('materias', id), exam_date: exam_date || null });
export const removeSubject = (id) => store.del('materias', id);
export const wipe = store.wipe;

/* tutor */
export const chats = async () => newest(await store.list('chats'), 'updated_at');
export async function chat(id) {
  const [c, m] = await Promise.all([need('chats', id), store.get('mensajes', id)]);
  return { ...c, document: c.document_id ? (await store.get('documentos', c.document_id))?.name : null, messages: m?.items ?? [] };
}
export const removeChat = async (id) => { await store.del('chats', id); await store.del('mensajes', id); };
const size = (x) => new TextEncoder().encode(JSON.stringify(x)).length;

export async function tutor({ message, chat_id, subject_id, document_id }, on, signal) {
  requirePlan();
  const content = text(message, 20000, 'Escribe tu pregunta.');
  const user = await profile();
  const c = chat_id ? await chat(chat_id) : { id: store.newId(), subject_id: subject_id ?? null, document_id: document_id ?? null, title: content.slice(0, 60), messages: [] };
  const [doc, subs, exams] = await Promise.all([docText(c.document_id), subjects(), doneExams()]);
  const weak = mastery(exams).filter((t) => t.reforzar && (t.subject_id ?? null) === c.subject_id).slice(0, 6).map((t) => t.tema);
  const system = tutorSystem({ name: user.name, level: user.level, subject: subs.find((s) => s.id === c.subject_id)?.name, weak, hasDoc: Boolean(doc) }) + (doc ? `\n\n<documento>\n${doc}\n</documento>` : '');
  let history = c.messages;
  while (history.length && size(history) + size(system) > 225_000) history = history.slice(2);
  const naming = chat_id ? null : ai.json({
    tier: 'quick', system: 'Clasifica el mensaje de un estudiante. "titulo": título de la conversación, máximo 6 palabras. "tema": tema concreto, de 2 a 5 palabras; cadena vacía si es un saludo o no trata de un tema de estudio. En español.',
    format: '{"titulo":"…","tema":"…"}', messages: [{ role: 'user', content: content.slice(0, 2000) }],
  }).catch(() => null);
  let shown = '', failure;
  try { shown = await ai.stream({ system, messages: [...history, { role: 'user', content }] }, (t) => { shown = t; on.text(t); }, signal); on.text(shown); } catch (e) { failure = e; }
  if (failure?.code === 'refused') shown = '';
  if (shown.trim()) {
    let items = [...c.messages, { role: 'user', content }, { role: 'assistant', content: shown }];
    while (items.length > 2 && size(items) > 230_000) items = items.slice(2);
    const meta = { title: c.title, subject_id: c.subject_id, document_id: c.document_id, updated_at: Date.now() };
    await store.put('mensajes', c.id, { items }); await store.put('chats', c.id, meta);
    naming?.then(async (n) => {
      if (n?.titulo) { await store.put('chats', c.id, { ...meta, title: String(n.titulo).slice(0, 80) }); on.title?.(); }
      if (n?.tema) await touchTopic(c.subject_id, n.tema);
    }).catch(() => {});
  }
  if (failure) throw Object.assign(failure, { saved: shown.trim() ? c.id : null });
  return shown.trim() ? c.id : null;
}

/* investigación */
export const researches = async () => newest(await store.list('investigaciones'));
export const research = async (id) => ({ ...await need('investigaciones', id), ...await need('respuestas', id) });
export const removeResearch = async (id) => { await store.del('investigaciones', id); await store.del('respuestas', id); };
export async function investigate({ question, subject_id, from }, emit, signal) {
  requirePlan();
  question = text(question, 1000, 'Escribe qué quieres investigar.');
  let out;
  try { out = await runResearch({ ai, question, from: Number(from) || null, level: (await profile()).level, fetchPages, emit, signal }); } catch (e) { if (signal.aborted) return null; throw e; }
  if (!out) return null;
  const id = store.newId(), r = { question, subject_id: subject_id || null, created_at: Date.now() };
  let unsaved;
  try { await store.put('respuestas', id, out); await store.put('investigaciones', id, r); } catch (e) { unsaved = e.message; }
  return { id, ...r, ...out, unsaved };
}

/* documentos */
export const documents = async () => newest(await store.list('documentos'));
export const document_ = (id) => need('documentos', id);
export async function addDocument(file, subject_id, onStatus) {
  requirePlan();
  const { text: t, notes } = await readFile(file, onStatus), id = store.newId();
  await store.put('textos', id, { text: t });
  await store.put('documentos', id, { name: file.name.slice(0, 150) || 'documento', size: file.size, subject_id: subject_id || null, notes, summary: null, created_at: Date.now() });
  return id;
}
export const removeDocument = async (id) => { await store.del('documentos', id); await store.del('textos', id); };
export async function summarize(id, onText, signal) {
  requirePlan();
  const [d, t] = await Promise.all([need('documentos', id), docText(id)]);
  if (!t) throw new UserError('No encontré el texto de ese documento. Súbelo otra vez.');
  const summary = await ai.stream({ system: summarySystem((await profile()).level), messages: [{ role: 'user', content: `<documento nombre="${d.name.replace(/["<>]/g, '')}">\n${t}\n</documento>\n\nPrepara el resumen de estudio de este documento.` }] }, onText, signal);
  if (!signal?.aborted) await store.put('documentos', id, { ...d, summary });
  return summary;
}

/* exámenes */
export const exams = async () => newest(await store.list('examenes')).map((e) => ({ id: e.id, title: e.title, subject_id: e.subject_id, score: e.score, created_at: e.created_at, submitted_at: e.submitted_at, total: e.questions.length }));
export async function exam(id) { const e = await need('examenes', id); return { ...e, questions: e.questions.map(publicQuestion) }; }
export const removeExam = (id) => store.del('examenes', id);
export async function createExam(b) {
  requirePlan();
  const sid = b.subject_id || null, topics = String(b.topics ?? '').trim().slice(0, 1000);
  if (!sid && !b.document_id && !topics) throw new UserError('Elige una materia, escribe los temas o selecciona un documento.');
  const [user, subs, done, doc, t] = await Promise.all([profile(), subjects(), doneExams(), b.document_id ? need('documentos', b.document_id) : null, docText(b.document_id)]);
  const count = Math.min(20, Math.max(3, Number(b.count) || 10));
  const e = await generateExam(ai, { subject: subs.find((s) => s.id === sid)?.name, topics, count, type: Object.hasOwn(TYPES, b.type ?? '') ? b.type : 'mixto', level: user.level, knownTopics: mastery(done).filter((x) => (x.subject_id ?? null) === sid).map((x) => x.tema).slice(0, 30), docText: t });
  const id = store.newId();
  await store.put('examenes', id, { title: e.title, questions: e.questions, subject_id: sid ?? doc?.subject_id ?? null, minutes: Number(b.minutes) || null, created_at: Date.now() });
  return id;
}
// Calificar un simulacro ya empezado se permite aunque termine la prueba: no se pierde el trabajo.
export async function submitExam(id, given) {
  const e = await need('examenes', id);
  if (e.submitted_at) return;
  const answers = e.questions.map((q, i) => q.tipo === 'abierta' ? (typeof given[i] === 'string' ? given[i].slice(0, 5000) : null) : (Number.isInteger(given[i]) && q.opciones[given[i]] !== undefined ? given[i] : null));
  const r = await gradeExam(ai, e.questions, answers, (await profile()).level);
  await store.put('examenes', id, { ...e, answers, result: r, score: r.score, submitted_at: Date.now() });
  for (const t of r.topics) await touchTopic(e.subject_id, t.tema).catch(() => {});
}

/* progreso */
export async function progress() {
  const [done, topics, subs, c, r, d] = await Promise.all([doneExams(), store.list('temas'), subjects(), store.list('chats'), store.list('investigaciones'), store.list('documentos')]);
  const known = new Set(subs.map((s) => s.id)), fix = (x) => ({ ...x, subject_id: known.has(x.subject_id) ? x.subject_id : null });
  return { mastery: mastery(done.map(fix)), topics: newest(topics, 'last_at').slice(0, 100).map(fix), exams: done.map(fix), counts: { chats: c.length, research: r.length, documents: d.length } };
}
