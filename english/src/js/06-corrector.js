/* ---------- Corrección por reglas ----------
   Todo se compara con respuestas y patrones escritos de antemano. No interviene ninguna IA. */
const BRIT = { colour: 'color', favourite: 'favorite', neighbour: 'neighbor', neighbours: 'neighbors', realise: 'realize', realised: 'realized', organise: 'organize', apologise: 'apologize', apologised: 'apologized', analysed: 'analyzed', travelled: 'traveled', centre: 'center', theatre: 'theater', programme: 'program', favour: 'favor', rumour: 'rumor', grey: 'gray', recognise: 'recognize', recognised: 'recognized', mum: 'mom', okay: 'ok', metre: 'meter', cheque: 'check', learnt: 'learned', dreamt: 'dreamed' };
const NUMS = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');
const limpia = (s) => s.toLowerCase().replace(/[’‘`´]/g, "'").replace(/[“”"«».,!?¡¿;:()…]/g, ' ').replace(/[—–-]/g, ' ').replace(/\s+/g, ' ').trim();
const palabrasDe = (s) => limpia(s).split(' ').filter(Boolean).map((w) => BRIT[w] || (/^\d+$/.test(w) && NUMS[+w]) || w);

/** Formas equivalentes de una frase, con las contracciones abiertas. */
function formas(s) {
  let l = [''];
  for (const w of palabrasDe(s)) {
    let m, op;
    if (w === "can't" || w === 'cannot') op = ['can not'];
    else if (w === "won't") op = ['will not'];
    else if (w === "shan't") op = ['shall not'];
    else if (w === "let's") op = ["let us"];
    else if ((m = w.match(/^(.+)n't$/))) op = [m[1] + ' not'];
    else if ((m = w.match(/^(.+)'(ll|ve|re|m)$/))) op = [`${m[1]} ${{ ll: 'will', ve: 'have', re: 'are', m: 'am' }[m[2]]}`];
    else if ((m = w.match(/^(.+)'d$/))) op = [m[1] + ' would', m[1] + ' had'];
    else if ((m = w.match(/^(he|she|it|that|there|here|what|where|who|how|when|everybody|everyone|nobody|somebody|someone)'s$/))) op = [m[1] + ' is', m[1] + ' has'];
    else op = [w];
    l = l.flatMap((x) => op.map((o) => (x ? x + ' ' : '') + o)).slice(0, 16);
  }
  return l.map((x) => x.replace(/\b(\w+) not (i|you|he|she|it|we|they)\b/g, (t, a, b) => /^(do|does|did|is|are|was|were|have|has|had|can|could|will|would|should)$/.test(a) ? `${a} ${b} not` : t));
}
function lev(a, b) {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] !== b[j - 1])); p = t; } }
  return d[b.length];
}
/** ¿Es un simple desliz de teclado? Nunca perdona terminaciones (-s, -ed, -ing) ni palabras que existen. */
function errata(u, c) {
  if (c.length < 5 || Math.abs(u.length - c.length) > 1 || busca(u)) return false;
  if (lev(u, c) !== 1) return u.length === c.length && [...u].sort().join('') === [...c].sort().join('') && lev(u, c) === 2;
  return u.slice(-2) === c.slice(-2);
}
/** Compara una respuesta escrita con las aceptadas. */
function compara(resp, buenas) {
  const us = formas(resp);
  for (const b of buenas) for (const f of formas(b)) if (us.includes(f)) return { ok: true };
  for (const b of buenas) for (const f of formas(b)) for (const u of us) {
    const a = u.split(' '), c = f.split(' ');
    if (a.length !== c.length) continue;
    const dif = a.map((w, i) => w === c[i] ? -1 : i).filter((i) => i >= 0);
    if (dif.length === 1 && errata(a[dif[0]], c[dif[0]])) return { ok: true, casi: `Cuidado con la ortografía: se escribe «${c[dif[0]]}».` };
  }
  return { ok: false };
}
/** Alineación de palabras (subsecuencia común más larga). */
function alinea(a, b) {
  const n = a.length, m = b.length, t = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const s = []; let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { s.push(['=', b[j]]); i++; j++; } else if (j < m && (i === n || t[i][j + 1] >= t[i + 1][j])) s.push(['+', b[j++]]); else s.push(['-', a[i++]]);
  }
  return { s, comunes: t[0][0] };
}
/** Explica en español qué cambia entre la respuesta y la solución. */
function explicaDif(resp, buenas) {
  const u = palabrasDe(resp);
  let mejor = null;
  for (const b of buenas) { const r = alinea(u, palabrasDe(b)); if (!mejor || r.comunes > mejor.comunes) mejor = { ...r, b }; }
  const g = []; let act = null;
  for (const [k, w] of mejor.s) { if (k === '=') { act = null; continue; } if (!act) g.push(act = { q: [], p: [] }); (k === '+' ? act.p : act.q).push(w); }
  const orden = [...u].sort().join() === palabrasDe(mejor.b).sort().join();
  if (orden) return { sol: mejor.b, notas: ['Usaste las palabras correctas, pero en otro orden.'] };
  const notas = u.length < 2 && palabrasDe(mejor.b).length > 3 ? [] : g.slice(0, 3).map(({ q, p }) => q.length && p.length ? `Cambia «${q.join(' ')}» por «${p.join(' ')}».` : p.length ? `Falta «${p.join(' ')}».` : `Sobra «${q.join(' ')}».`);
  const regla = revisaTexto(resp).find((x) => x.tipo === 'error');
  if (regla) notas.push(regla.por);
  return { sol: mejor.b, notas };
}

/* Errores típicos de hispanohablantes. Cada regla: patrón, corrección propuesta y explicación. */
const REGLAS = [
  [/\b(i|you|we|they) (?:have) (\d+|[a-z]+teen|(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[- ][a-z]+)?) years(?! (?:of|in|as|to|left|working|there|here|teaching|ago))/gi, 'I am … years old', 'La edad se expresa con «to be»: «I am twenty years old».'],
  [/\b(he|she) has (\d+|[a-z]+teen|(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[- ][a-z]+)?) years(?! (?:of|in|as|to|left|working|there|here|teaching|ago))/gi, 'She is … years old', 'La edad se expresa con «to be»: «She is twenty years old».'],
  [/\b(have|has|had) (hungry|thirsty|cold|hot|sleepy|afraid|right)\b(?! (?:water|weather|drinks?|coffee|food|meals?|chocolate|milk|air|now|here|away))/gi, 'be + adjetivo', '«Tener hambre, sed, frío, miedo o razón» se dice con «to be»: «I am hungry».'],
  [/\b(he|she|it) (have|do|go|want|need|like|work|live|play|make|think|know|say)\b(?! not\b)/gi, '-s en tercera persona', 'Con «he, she, it» el verbo en presente lleva -s: «she works», «he has».', (t, i, s) => !/\b(does|did|do|can|could|will|would|should|must|might|may|let|make|made|help|see|saw|hear|heard|that|if|did not|didn't|doesn't|don't)\s+(\w+\s+)?$/i.test(s.slice(0, i))],
  [/\b(he|she|it) don'?t\b/gi, "doesn't", 'Con «he, she, it» la negativa es «doesn\'t».'],
  [/\b(didn't|did not|doesn't|does not|don't|do not) (\w+ed|went|saw|had|was|were|ate|took|came|made|got|bought|has|goes|likes|wants|works)\b/gi, 'auxiliar + verbo base', 'Después de «do, does, did» el verbo va en su forma base: «I didn\'t go».', (t) => !/(need|feed|speed|succeed|proceed|exceed)$/i.test(t)],
  [/\b(can|could|must|should|will|would|might|may) to\b/gi, 'sin «to»', 'Después de un verbo modal no se pone «to»: «I can swim».'],
  [/\b(peoples? is|people was|people has)\b/gi, 'people are', '«People» es plural en inglés: «people are», «people have».'],
  [/\b(informations|advices|furnitures|homeworks|luggages|equipments|knowledges)\b/gi, 'sin plural', 'Esta palabra no se cuenta en inglés, así que no tiene plural.'],
  [/\b(news|money|information|advice|furniture) (are|were|have)\b/gi, 'verbo en singular', 'Esta palabra es singular en inglés: «the news is good».'],
  [/\b(depends? of|dependent of)\b/gi, 'depend on', 'Se dice «depend on».'],
  [/\b(married with)\b/gi, 'married to', '«Casado con» es «married to».'],
  [/\b(good|bad) in (\w+ing|english|math|maths|sports|music)\b/gi, 'good at', 'Se dice «good at» o «bad at».'],
  [/\b(think in|thinking in|thought in)\b(?! (?:english|spanish|terms|silence|pictures|french))/gi, 'think about', '«Pensar en» es «think about» o «think of».'],
  [/\b(listen|listens|listened|listening) (music|the|my|a|podcasts?|songs)\b/gi, 'listen to', '«Listen» necesita «to»: «listen to music».'],
  [/\b(arrive|arrives|arrived) to\b/gi, 'arrive at / in', 'Se dice «arrive at» un lugar concreto y «arrive in» una ciudad o país.'],
  [/\b(explain|explains|explained|suggest|suggests|suggested|said|say|says) (me|him|her|us|them)\b/gi, 'explain to me', 'Este verbo no lleva la persona directamente: «explain it to me», «he said to me», o usa «tell».'],
  [/\b(more) (\w+er)\b/gi, 'un solo comparativo', 'No combines «more» con -er: «bigger» o «more expensive».', (t) => /^(big|small|tall|cheap|fast|easy|easi|old|young|long|short|high|low|strong|nice|safe|happi|bigg|hott|cold|warm|clean|quiet|slow)/i.test(t.split(' ')[1])],
  [/\b(enjoy|avoid|finish|mind|enjoyed|avoided|finished) to \w+/gi, 'verbo + -ing', 'Después de este verbo va -ing: «I enjoy cooking».'],
  [/\b(for|without|before|after|about) to \w+/gi, 'preposición + -ing', 'Después de una preposición va -ing. Para expresar finalidad basta con «to»: «I came to help».', (t) => !/^(before|after|about) to/i.test(t)],
  [/\bif (?:(?:i|he|she|we|they|it) (?:would|will)|you will)\b/gi, 'if + presente o pasado', 'Después de «if» no suele ir «will» ni «would»: «If I had time, I would go».'],
  [/\b(since) (\d+|two|three|four|five|six|ten|many|several) (years|months|days|weeks|hours)\b(?! ago)/gi, 'for + duración', 'Con una duración se usa «for»: «for three years».'],
  [/\b(in) (monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?\b/gi, 'on + día', 'Con los días se usa «on»: «on Monday».'],
  [/\b(on|at) (january|february|march|april|june|july|august|september|october|november|december)\b(?! \d)/gi, 'in + mes', 'Con los meses se usa «in»: «in July».'],
  [/\b(in the night)\b/gi, 'at night', 'Lo habitual es «at night».'],
  [/\b(make|made|making) (a )?(photos?|pictures?|homework)\b/gi, 'take a photo / do homework', 'Se dice «take a photo» y «do homework».'],
  [/\b(do|did|done|doing) (a |many |some )?(mistakes?|decisions?|noise)\b/gi, 'make a mistake', 'Se dice «make a mistake», «make a decision», «make noise».'],
  [/\b(the last|last) (\w+) (i|he|she|we|they) (go|see|visit|travel|buy|eat)\b/gi, 'pasado', 'Con un momento terminado, el verbo va en pasado.'],
  [/\b(i) (am|was) agree\b/gi, 'I agree', '«Estoy de acuerdo» es «I agree», sin «am».'],
  [/\bi born\b/gi, 'I was born', '«Nací» es «I was born».'],
  [/\b(despite of)\b/gi, 'despite', 'Se dice «despite» o «in spite of», sin mezclarlos.'],
  [/\b(assist to|assisted to) (the|a|my) (class|school|meeting|conference|course|party|university)/gi, 'attend', '«Asistir a» es «attend».'],
  [/\b(two|three|four|five|six|seven|eight|nine|ten|many|several) (brother|sister|friend|cat|dog|book|car|house|day|week|month|year|student|teacher|apple|egg|child|person|man|woman)\b(?!['-])/gi, 'plural', 'Después de un número mayor que uno, el sustantivo va en plural.'],
  [/\b(childs|childrens|mans|womans|foots|tooths|persons)\b/gi, 'plural irregular', 'Es un plural irregular: children, men, women, feet, teeth, people.'],
  [/\b(an) (?=[bcdfgjklmnpqrstvwxyz])(?!hour|honest|heir|honou?r|mp|fbi|x-)\w+/gi, 'a + consonante', '«An» solo va antes de sonido de vocal.'],
  [/\b(a) (?=[aeio])(?!one|once|eu|ew)\w+/gi, 'an + vocal', 'Antes de sonido de vocal se usa «an»: «an apple».', (t) => !/^a (one|once|euro\w*|ewe|i|a|in|is|and|or|as|at|on|it|if)$/i.test(t)],
  [/\b(\w+) \1\b/gi, 'palabra repetida', 'Escribiste la misma palabra dos veces seguidas.', (t) => !/^(had|that|very|really|no|bye|so) /i.test(t) && /[a-z]/i.test(t)],
  [/\b(colour|favourite)\b(?=[^]*\b(color|favorite)\b)/gi, 'una sola variante', 'Mezclas ortografía británica y estadounidense. Elige una.'],
  [/[^\x00-\x7F’‘“”—–…éèêïçñáíóúüöä£€°]|[¿¡]/g, 'signos', 'El inglés no usa signos de apertura «¿» ni «¡».', (t) => t === '¿' || t === '¡'],
  [/\b(dont|doesnt|didnt|cant|wont|isnt|arent|wasnt|werent|havent|hasnt|im|ive|youre|theyre)\b/gi, 'apóstrofo', 'Falta el apóstrofo: «don\'t», «I\'m», «isn\'t».'],
];
/** Revisa un texto libre y devuelve observaciones con su posición. */
function revisaTexto(t) {
  const s = t.replace(/[’]/g, "'"), r = [];
  for (const [re, sug, por, si] of REGLAS) for (const m of s.matchAll(re)) if (!si || si(m[0], m.index, s)) r.push({ i: m.index, t: t.substr(m.index, m[0].length), sug, por, tipo: 'error' });
  // Sujeto omitido, el calco más frecuente del español
  for (const m of s.matchAll(/(^|[.!?]\s+|, (?:and|but|because) )(is|was|has) (a|an|the|very|my|not|important|necessary|difficult|easy|possible|good|bad|big|small|raining|cold|hot|beautiful)\b(?![^.!]*\?)/gi)) r.push({ i: m.index + m[1].length, t: m[0].slice(m[1].length), sug: 'It is… / She is…', por: 'Parece que falta el sujeto. En inglés es obligatorio: «It is important».', tipo: 'error' });
  for (const m of s.matchAll(/\bi\b(?!\.e|')/g)) if (m[0] === 'i') r.push({ i: m.index, t: 'i', sug: 'I', por: 'El pronombre «I» siempre va en mayúscula.', tipo: 'forma' });
  for (const m of s.matchAll(/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|april|june|july|august|september|october|november|december|english|spanish|french|german|italian)\b/g)) r.push({ i: m.index, t: m[0], sug: mayus(m[0]), por: 'Días, meses e idiomas llevan mayúscula en inglés.', tipo: 'forma' });
  for (const m of s.matchAll(/(^|[.!?]\s+)([a-z])(\w*)/g)) if (!(m[2] === 'i' && !m[3])) r.push({ i: m.index + m[1].length, t: m[2] + m[3], sug: mayus(m[2] + m[3]), por: 'Cada oración empieza con mayúscula.', tipo: 'forma' });
  if (s.trim().length > 20 && !/[.!?]["”')]*\s*$/.test(s) && !/\b(regards|sincerely|faithfully|wishes|love|yours|best),?\s+[A-ZÁÉÍÓÚÑ][\wáéíóúñü. ]*$/i.test(s)) r.push({ i: s.length, t: '', sug: '.', por: 'Cierra el texto con un signo de puntuación.', tipo: 'forma' });
  const visto = new Set();
  return r.sort((a, b) => a.i - b.i).filter((x) => { const k = x.por + '|' + x.t.toLowerCase(); if (visto.has(k)) return false; visto.add(k); return true; });
}
const cuentaPal = (t) => (t.match(/[A-Za-zÀ-ÿ0-9]+(?:['’-][A-Za-zÀ-ÿ0-9]+)*/g) || []).length;
