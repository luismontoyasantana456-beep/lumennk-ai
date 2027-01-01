/* ---------- Contenido educativo ----------
   Los textos viven en bloques de texto del propio documento. Aquí se leen una sola vez al abrir. */
const NIVELES = [
  { id: 'A1', nombre: 'Principiante', meta: 'Presentarte, hablar de tu rutina y resolver lo básico.' },
  { id: 'A2', nombre: 'Elemental', meta: 'Contar lo que hiciste, comparar y moverte de viaje.' },
  { id: 'B1', nombre: 'Intermedio', meta: 'Opinar, imaginar situaciones y transmitir mensajes.' },
  { id: 'B2', nombre: 'Intermedio alto', meta: 'Debatir, negociar y expresarte con naturalidad.' },
  { id: 'C1', nombre: 'Avanzado', meta: 'Matizar, persuadir y dominar el registro formal.' },
];
const PARTES = [
  { k: 'v1', nombre: 'Palabras 1', largo: 'Vocabulario, primera parte', icono: 'languages', hab: 'vocabulario' },
  { k: 'v2', nombre: 'Palabras 2', largo: 'Vocabulario, segunda parte', icono: 'layers', hab: 'vocabulario' },
  { k: 'g', nombre: 'Gramática', largo: 'Gramática', icono: 'spell-check', hab: 'gramatica' },
  { k: 'o', nombre: 'Escucha', largo: 'Comprensión auditiva', icono: 'headphones', hab: 'escucha' },
  { k: 'l', nombre: 'Lectura', largo: 'Comprensión de lectura', icono: 'book-open', hab: 'lectura' },
  { k: 'd', nombre: 'Diálogo', largo: 'Conversación interactiva', icono: 'message-circle', hab: 'conversacion' },
  { k: 'h', nombre: 'Habla', largo: 'Expresión oral', icono: 'mic', hab: 'habla' },
  { k: 'w', nombre: 'Escritura', largo: 'Expresión escrita', icono: 'pencil', hab: 'escritura' },
  { k: 'ex', nombre: 'Examen', largo: 'Examen de la unidad', icono: 'trophy', hab: 'gramatica' },
];
const CLASES = { n: 'sustantivo', v: 'verbo', adj: 'adjetivo', adv: 'adverbio', prep: 'preposición', conj: 'conjunción', pron: 'pronombre', int: 'expresión', phr: 'expresión', art: 'artículo' };

const UNIDADES = [], EXTRA = {}, DIC = new Map();

function parteFrase(s) { const m = s.match(/^(.*?)\*(.+?)\*(.*)$/); return m ? { a: m[1], m: m[2], z: m[3], todo: m[1] + m[2] + m[3] } : { a: '', m: '', z: s, todo: s }; }

function leeUnidades(texto, nivel) {
  let u, sec, dia;
  for (const raw of texto.split('\n')) {
    const l = raw.trim();
    if (!l) continue;
    if (l.startsWith('# ')) {
      const [id, titulo, meta, icono] = l.slice(2).split('|');
      u = { id, nivel, n: +id.split('-')[1], titulo, meta, icono, v: [], g: { titulo: '', bloques: [], errores: [] }, q: [], s: [], d: null, r: null, w: null };
      UNIDADES.push(u); continue;
    }
    if (l[0] === '@') {
      sec = l[1]; const resto = l.slice(2).trim();
      if (sec === 'g') u.g.titulo = resto;
      if (sec === 'd') { const [titulo, quien] = resto.split('|'); u.d = { titulo, quien, pasos: [] }; }
      if (sec === 'r') u.r = { titulo: resto, parrafos: [], q: [] };
      if (sec === 'w') { const [consigna, min, ...req] = resto.split('|'); u.w = { consigna, min: +min, req: req.join('|').split(';').map((x) => { const i = x.indexOf('='); return { t: x.slice(0, i), re: x.slice(i + 1) }; }), modelo: '' }; }
      continue;
    }
    const c = l.split('|');
    if (sec === 'v') { const f = parteFrase(c[3]); u.v.push({ en: c[0], cl: c[1], es: c[2], f, fes: c[4], u: u.id, nivel }); }
    else if (sec === 'g') {
      const k = l[0], r = l.slice(2).split('|');
      if (k === 'p') u.g.bloques.push({ k, t: r[0] });
      else if (k === 't') u.g.bloques.push({ k, cab: r, filas: [] });
      else if (k === 'r') u.g.bloques.at(-1).filas.push(r);
      else if (k === 'x') u.g.bloques.push({ k, en: r[0], es: r[1] });
      else if (k === '!') u.g.errores.push({ mal: r[0], bien: r[1], por: r[2] });
    } else if (sec === 'q') u.q.push({ q: c[0], op: c[1].split(';'), exp: c[2] });
    else if (sec === 's') u.s.push({ en: c[0], es: c[1], alt: c[2] ? c[2].split(';') : [] });
    else if (sec === 'd') {
      const k = l[0], r = l.slice(2).split('|');
      if (k === 'A') u.d.pasos.push(dia = { en: r[0], es: r[1], op: [] });
      else dia.op.push({ en: r[0], nota: r[1], ok: k === '+' });
    } else if (sec === 'r') {
      if (l[0] === '?') { const r = l.slice(2).split('|'); u.r.q.push({ q: r[0], op: r[1].split(';'), exp: r[2] }); } else u.r.parrafos.push(l);
    } else if (sec === 'w') u.w.modelo = l.slice(2);
  }
}

function leeContenido() {
  for (const n of NIVELES) leeUnidades($('#c-' + n.id.toLowerCase()).textContent, n.id);
  let s;
  for (const raw of $('#c-extra').textContent.split('\n')) {
    const l = raw.trim();
    if (!l) continue;
    if (l[0] === '@') EXTRA[s = l.slice(1)] = []; else EXTRA[s].push(l.split('|'));
  }
  // Diccionario: las palabras de las unidades tienen ejemplo; las demás completan la cobertura.
  for (const u of UNIDADES) for (const w of u.v) {
    const k = w.en.toLowerCase(), e = DIC.get(k);
    if (e) { for (const t of w.es.split('; ')) if (!e.es.includes(t)) e.es += '; ' + t; e.ej.push([w.f.todo, w.fes]); }
    else DIC.set(k, { en: w.en, cl: w.cl, es: w.es, nivel: w.nivel, ej: [[w.f.todo, w.fes]] });
  }
  for (const [en, cl, es] of EXTRA.dic) { const k = en.toLowerCase(); if (!DIC.has(k)) DIC.set(k, { en, cl, es, nivel: '', ej: [] }); }
  for (const [base, , , es] of EXTRA.verbos) if (!DIC.has(base)) DIC.set(base, { en: base, cl: 'v', es, nivel: '', ej: [] });
  EXTRA.irreg = new Map();
  for (const [b, p, pp] of EXTRA.verbos) for (const f of [...p.split(' / '), pp]) if (f !== b && !EXTRA.irreg.has(f)) EXTRA.irreg.set(f, b);
  for (const f of ['am', 'is', 'are']) EXTRA.irreg.set(f, 'be');
  EXTRA.irreg.set('has', 'have'); EXTRA.irreg.set('does', 'do'); EXTRA.irreg.set('children', 'child'); EXTRA.irreg.set('men', 'man'); EXTRA.irreg.set('women', 'woman'); EXTRA.irreg.set('feet', 'foot'); EXTRA.irreg.set('best', 'good');
}
const unidad = (id) => UNIDADES.find((u) => u.id === id);
const deNivel = (n) => UNIDADES.filter((u) => u.nivel === n);

/** Busca una palabra tal como aparece en un texto, aunque esté conjugada o en plural. */
function busca(p) {
  let w = p.toLowerCase().replace(/[’]/g, "'").replace(/^[^a-z]+|[^a-z]+$/g, '');
  if (!w) return null;
  const da = (x) => DIC.get(x) || null;
  if (da(w)) return da(w);
  if (EXTRA.irreg.has(w)) return da(EXTRA.irreg.get(w));
  w = w.replace(/n't$|'(s|re|ve|ll|d|m)$/, '');
  if (w === 'ca') w = 'can'; if (w === 'wo') w = 'will';
  const c = [w];
  if (/ies$|ied$/.test(w)) c.push(w.slice(0, -3) + 'y');
  if (/s$/.test(w)) c.push(w.slice(0, -1), w.slice(0, -2));
  if (/ed$|er$/.test(w)) c.push(w.slice(0, -2), w.slice(0, -1), w.slice(0, -3));
  if (/ing$|est$/.test(w)) c.push(w.slice(0, -3), w.slice(0, -3) + 'e', w.slice(0, -4));
  if (/ier$/.test(w)) c.push(w.slice(0, -3) + 'y'); if (/iest$/.test(w)) c.push(w.slice(0, -4) + 'y');
  if (/ly$/.test(w)) c.push(w.slice(0, -2));
  for (const x of c) { if (x.length > 1 && da(x)) return da(x); if (EXTRA.irreg.has(x)) return da(EXTRA.irreg.get(x)); }
  return null;
}
