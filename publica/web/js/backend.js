// Mismas acciones que claude/js/backend.js, resueltas por el servidor.
import { api, live, me } from './api.js';

const id = (v) => v == null ? null : String(v), fix = (x) => ({ ...x, ...('id' in x && { id: id(x.id) }), subject_id: id(x.subject_id) });
const list = async (path) => (await api('GET', path)).map(fix), one = async (path) => fix(await api('GET', path));
export const aiReady = async () => true, persistent = async () => true;

export const profile = async () => (await me()).user ?? { name: '', level: 'preparatoria' };
export async function saveProfile(p) { await api('POST', '/entrar', { name: p.name, level: p.level }); await me(true); }
export const subjects = async () => (await me()).user ? list('/subjects') : [];
export const addSubject = (b) => api('POST', '/subjects', b);
export const setExamDate = (i, exam_date) => api('PATCH', `/subjects/${i}`, { exam_date: exam_date || null });
export const removeSubject = (i) => api('DELETE', `/subjects/${i}`);
export const wipe = () => api('DELETE', '/study');

export const chats = () => list('/chats');
export const chat = async (i) => { const c = await one(`/chats/${i}`); return { ...c, document_id: id(c.document_id) }; };
export const removeChat = (i) => api('DELETE', `/chats/${i}`);
export async function tutor(b, on, signal) {
  let cid = b.chat_id ?? null, text = '';
  try { await live('/tutor', b, (e, d) => { if (e === 'chat') cid = id(d.id); if (e === 'delta') on.text(text += d.text); if (e === 'title') on.title?.(); }, signal); }
  catch (e) { throw Object.assign(e, { saved: text.trim() ? cid : null }); }
  return text.trim() ? cid : null;
}

export const researches = () => list('/research');
export const research = (i) => one(`/research/${i}`);
export const removeResearch = (i) => api('DELETE', `/research/${i}`);
export async function investigate(b, emit, signal) {
  let out = null, text = '';
  await live('/research', b, (e, d) => { if (e === 'done') out = fix({ subject_id: b.subject_id || null, created_at: Date.now(), ...d }); else if (e === 'delta') emit(e, { text: text += d.text }); else emit(e, d); }, signal);
  return out;
}

const doc = (d) => ({ ...d, summary: d.summary ?? (d.has_summary ? ' ' : null) });
export const documents = async () => (await list('/documents')).map(doc);
export const document_ = (i) => one(`/documents/${i}`);
export async function addDocument(file, subject_id, onStatus) {
  if (file.size > 20 * 1024 * 1024) throw new Error('El archivo supera 20 MB. Divídelo o comprímelo y súbelo otra vez.');
  onStatus(`Subiendo ${file.name}`);
  const q = new URLSearchParams({ name: encodeURIComponent(file.name), ...(subject_id && { subject_id }) });
  return id((await api('POST', `/documents?${q}`, new Blob([file], { type: 'application/octet-stream' }))).id);
}
export const removeDocument = (i) => api('DELETE', `/documents/${i}`);
export async function summarize(i, onText, signal) { let text = ''; await live(`/documents/${i}/summary`, null, (e, d) => { if (e === 'delta') onText(text += d.text); }, signal); return text; }

export const exams = () => list('/exams');
export const exam = (i) => one(`/exams/${i}`);
export const removeExam = (i) => api('DELETE', `/exams/${i}`);
export const createExam = async (b) => id((await api('POST', '/exams', b)).id);
export const submitExam = (i, answers) => api('POST', `/exams/${i}/submit`, { answers });
export async function progress() { const p = await api('GET', '/progress'); return { ...p, mastery: p.mastery.map(fix), topics: p.topics.map(fix), exams: p.exams.map(fix) }; }
