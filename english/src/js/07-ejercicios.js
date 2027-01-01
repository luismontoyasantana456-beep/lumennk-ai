/* ---------- Ejercicios ----------
   Un ejercicio es un objeto de datos; TIPOS dice cómo se muestra y se corrige. */
const TITULO_EJ = { mc: 'Elige la respuesta correcta', hueco: 'Completa la frase', sig: '¿Qué significa?', enIng: '¿Cómo se dice en inglés?', bien: '¿Cuál es la forma correcta?', oye: 'Escucha y elige lo que significa', oyeP: '¿Qué palabra escuchas?', resp: 'Elige la mejor respuesta', lee: 'Responde sobre el texto', banco: 'Ordena la traducción', escribe: 'Traduce al inglés', palabra: 'Escribe la palabra en inglés', cloze: 'Escribe la palabra que falta', dicta: 'Escribe lo que escuchas', parejas: 'Une cada palabra con su traducción', habla: 'Di esta frase en voz alta' };
const SIN_NOTA = ['ficha', 'guia', 'texto'];
const puntua = (ex) => !SIN_NOTA.includes(ex.t);
const esOido = (ex) => ex.t === 'dicta' || ex.oido;

/** Comprueba la forma de un ejercicio leído de una copia de seguridad. */
function exValido(x) {
  if (!esObj(x) || !TIPOS[x.t] || SIN_NOTA.includes(x.t)) return false;
  const tx = (s) => typeof s === 'string' && s.length < 3000, ls = (l) => Array.isArray(l) && l.length < 60 && l.every(tx);
  for (const k of ['q', 'es', 'en', 'exp', 'ti', 'pal', 'di', 'hab', 'pista', 'pas', 'a', 'z', 'resp']) if (x[k] !== undefined && !tx(x[k])) return false;
  for (const k of ['op', 'alt', 'fichas']) if (x[k] !== undefined && !ls(x[k])) return false;
  if (x.t === 'mc') return ls(x.op) && x.op.length > 1;
  if (x.t === 'parejas') return Array.isArray(x.pares) && x.pares.every((p) => ls(p) && p.length === 2);
  return tx(x.en);
}

/* ----- Fábrica de ejercicios a partir del contenido ----- */
const mc = (o) => ({ t: 'mc', ...o }); // op[0] siempre es la correcta
const otras = (w, lista, n = 3) => {
  const ok = (x) => x.en !== w.en && !x.es.split('; ').some((t) => w.es.split('; ').includes(t));
  const a = lista.filter((x) => ok(x) && x.cl === w.cl), b = lista.filter((x) => ok(x) && x.cl !== w.cl);
  const extra = a.length >= n ? [] : UNIDADES.filter((u) => u.nivel === w.nivel).flatMap((u) => u.v).filter((x) => ok(x) && x.cl === w.cl && !a.includes(x));
  const r = [];
  for (const x of [...baraja(a), ...baraja(extra), ...baraja(b)]) if (r.length < n && !r.some((y) => y.es === x.es || y.en === x.en || y.f.m.toLowerCase() === x.f.m.toLowerCase())) r.push(x);
  return r;
};
const G = {
  sig: (w, l) => mc({ ti: 'sig', q: w.en, di: w.en, op: [w.es, ...otras(w, l).map((x) => x.es)], pal: w.en, hab: 'vocabulario', exp: `${w.f.todo} ${w.fes}` }),
  enIng: (w, l) => mc({ ti: 'enIng', q: w.es, op: [w.en, ...otras(w, l).map((x) => x.en)], ing: true, pal: w.en, hab: 'vocabulario', exp: `${w.f.todo} ${w.fes}` }),
  hueco: (w, l) => mc({ ti: 'hueco', q: `${w.f.a}___${w.f.z}`, es: w.fes, op: [w.f.m, ...otras(w, l).map((x) => x.f.m)].map((x) => w.f.a ? minus(x) : mayus(x)), ing: true, pal: w.en, hab: 'vocabulario', exp: `«${w.en}» significa «${w.es}».` }),
  oyeP: (w, l) => mc({ ti: 'oyeP', q: '', oido: true, di: w.en, op: [w.en, ...otras(w, l).map((x) => x.en)], ing: true, pal: w.en, hab: 'escucha', exp: `«${w.en}» significa «${w.es}».` }),
  palabra: (w) => ({ t: 'escribe', ti: 'palabra', es: w.es, en: w.en, alt: [], pal: w.en, hab: 'vocabulario', pista: `${CLASES[w.cl]}, empieza por «${w.en[0]}»`, exp: `${w.f.todo} ${w.fes}` }),
  cloze: (w) => ({ t: 'escribe', ti: 'cloze', a: w.f.a, z: w.f.z, es: w.fes, en: w.f.m, alt: [], pal: w.en, hab: 'vocabulario', pista: `empieza por «${w.f.m[0].toLowerCase()}» y tiene ${plural(w.f.m.length, 'letra')}`, exp: `«${w.en}» significa «${w.es}».` }),
  parejas: (l) => ({ t: 'parejas', pares: l.map((w) => [w.en, w.es]), hab: 'vocabulario', en: l.map((w) => w.en).join(', ') }),
  gram: (q, nota) => mc({ ti: q.q.includes('___') ? 'hueco' : 'mc', q: q.q, op: q.op, ing: true, exp: q.exp, hab: 'gramatica', nota }),
  bien: (e) => mc({ ti: 'bien', q: '', op: [e.bien, e.mal], ing: true, exp: e.por, hab: 'gramatica' }),
  banco: (s, l) => ({ t: 'banco', es: s.es, en: s.en, alt: s.alt, fichas: fichasDe(s, l), hab: 'gramatica' }),
  escribe: (s) => ({ t: 'escribe', es: s.es, en: s.en, alt: s.alt, hab: 'escritura' }),
  dicta: (s) => ({ t: 'dicta', en: s.en, es: s.es, alt: [], hab: 'escucha' }),
  oye: (s, l) => mc({ ti: 'oye', q: '', oido: true, di: s.en, op: [s.es, ...toma(l.filter((x) => x.en !== s.en), 3).map((x) => x.es)], hab: 'escucha', exp: `«${s.en}»`, en: s.en, es: s.es }),
  habla: (s) => ({ t: 'habla', en: s.en, es: s.es, alt: s.alt, hab: 'habla' }),
  resp: (p) => mc({ ti: 'resp', q: p.en, di: p.en, op: [p.op[0].en, ...p.op.slice(1).map((o) => o.en)], ing: true, exp: p.op.slice(1).map((o) => o.nota)[0], notas: Object.fromEntries(p.op.slice(1).map((o) => [o.en, o.nota])), hab: 'conversacion' }),
  lee: (q, r) => mc({ ti: 'lee', q: q.q, op: q.op, ing: true, exp: q.exp, hab: 'lectura', pas: r.parrafos.join('\n') }),
};
const minus = (s) => /^(I|I'|English|Spanish|Monday|Friday|Christmas)\b/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1);
const enFichas = (s) => s.replace(/[.,!?;:"“”]/g, ' ').split(/\s+/).filter(Boolean);
function fichasDe(s, l) {
  const b = enFichas(s.en), set = new Set(b.map((x) => x.toLowerCase()));
  const sobra = [...new Set(l.filter((x) => x.en !== s.en).flatMap((x) => enFichas(x.en)))].filter((x) => !set.has(x.toLowerCase()) && !/^[A-Z][a-z]/.test(x));
  return baraja([...b, ...toma(sobra, b.length < 5 ? 2 : 3)]);
}
const tecleable = (w) => w.en.length <= 14 && w.cl !== 'phr';

function ejerciciosDe(u, k) {
  if (k === 'v1' || k === 'v2') {
    const l = k === 'v1' ? u.v.slice(0, 7) : u.v.slice(7), r = [], grupos = [l.slice(0, 3), l.slice(3, 5), l.slice(5)];
    let vistas = [];
    for (const g of grupos) {
      r.push(...g.map((w) => ({ t: 'ficha', en: w.en })));
      vistas = [...vistas, ...g];
      const x = g.flatMap((w) => [baraja([G.sig, G.enIng, G.oyeP])[0](w, u.v), G.hueco(w, u.v)]);
      r.push(...baraja(x));
    }
    r.push(G.parejas(toma(l, 5)), ...toma(l.filter(tecleable), 2).map(G.palabra), ...toma(l.filter((w) => !w.en.includes(' ')), 2).map(G.cloze));
    return r;
  }
  if (k === 'g') return [{ t: 'guia', u: u.id }, ...baraja(u.q).slice(0, 4).map((q) => G.gram(q)), ...u.g.errores.filter((e) => !/→|\/|\.\.\./.test(e.mal + e.bien)).map(G.bien), ...toma(u.s, 3).map((s) => G.banco(s, u.s)), ...toma(u.q, 8).map((q) => G.gram(q))].filter((x, i, a) => x.t !== 'mc' || a.findIndex((y) => y.q === x.q && y.op?.[0] === x.op[0]) === i);
  if (k === 'o') { const s = baraja(u.s), w = toma(u.v, 3); return [...s.slice(0, 4).map((x) => G.oye(x, u.s)), G.oyeP(w[0], u.v), G.oyeP(w[1], u.v), ...s.slice(4, 6).map((x) => G.oye(x, u.s)), ...s.slice(2, 6).map(G.dicta)]; }
  if (k === 'l') return [{ t: 'texto', u: u.id }, ...u.r.q.map((q) => G.lee(q, u.r))];
  if (k === 'h') return u.s.map(G.habla).slice(0, 7);
  return [];
}
/** Preguntas de examen de una unidad. */
function examenUnidad(u, n = { g: 5, v: 4, s: 3, o: 2, d: 1 }) {
  const v = toma(u.v, n.v), s = baraja(u.s);
  return [
    ...toma(u.q, n.g).map((q) => G.gram(q)),
    ...v.map((w, i) => i % 3 === 0 && tecleable(w) ? G.palabra(w) : i % 3 === 1 ? G.enIng(w, u.v) : G.hueco(w, u.v)),
    ...s.slice(0, n.s).map((x, i) => i % 2 ? G.escribe(x) : G.banco(x, u.s)),
    ...s.slice(n.s, n.s + n.o).map((x) => G.oye(x, u.s)),
    ...toma(u.d.pasos.filter((p) => p.op.length), n.d).map(G.resp),
  ];
}
function examenNivel(n) {
  const us = deNivel(n), q = us.flatMap((u) => examenUnidad(u, { g: 1, v: 1, s: 0, o: 0, d: 0 }));
  const s = toma(us, 5), r = uno(us).r;
  return [...baraja(q), ...s.map((u, i) => i % 2 ? G.escribe(uno(u.s)) : G.banco(uno(u.s), u.s)), ...toma(us, 4).map((u) => G.oye(uno(u.s), u.s)), ...toma(us, 3).map((u) => G.resp(uno(u.d.pasos.filter((p) => p.op.length)))), ...r.q.map((x) => G.lee(x, r))];
}
function examenGeneral() {
  return NIVELES.flatMap((n) => { const us = toma(deNivel(n.id), 5); return [...us.slice(0, 4).map((u) => G.gram(uno(u.q))), ...us.slice(0, 3).map((u) => G.hueco(uno(u.v), u.v)), G.resp(uno(us[3].d.pasos.filter((p) => p.op.length))), G.banco(uno(us[4].s), us[4].s), G.lee(uno(us[2].r.q), us[2].r)].map((x) => ({ ...x, niv: n.id })); });
}
const palabraObj = (en) => { for (const u of UNIDADES) { const w = u.v.find((x) => x.en.toLowerCase() === en); if (w) return [w, u]; } return null; };
function repasoDe(k, i) {
  const h = palabraObj(k);
  if (!h) { const d = DIC.get(k); const ts = d.es.split('; '), o = []; for (const x of baraja([...DIC.values()].filter((x) => x.cl === d.cl))) if (o.length < 3 && ![d, ...o].some((y) => y.es === x.es) && !x.es.split('; ').some((t) => ts.includes(t))) o.push(x); return mc({ ti: 'sig', q: d.en, di: d.en, op: [d.es, ...o.map((x) => x.es)], pal: d.en, hab: 'vocabulario' }); }
  const [w, u] = h, c = E.p.pal[k]?.c || 0, f = c < 2 ? [G.sig, G.hueco, G.enIng] : c < 4 ? [G.oyeP, G.enIng, G.cloze] : [G.palabra, G.cloze];
  const g = f[i % f.length];
  return (g === G.cloze || g === G.palabra) && !tecleable(w) ? G.enIng(w, u.v) : g(w, u.v);
}
/** Cambia un ejercicio de escucha o de habla por uno escrito equivalente. */
function sinSonido(ex) {
  if (ex.t === 'dicta' || ex.t === 'habla') return { t: 'escribe', es: ex.es, en: ex.en, alt: ex.alt || [], hab: 'escritura' };
  if (ex.ti === 'oye') return { t: 'escribe', es: ex.es, en: ex.en, alt: [], hab: 'escritura' };
  if (ex.pal && palabraObj(ex.pal.toLowerCase())) { const [w, u] = palabraObj(ex.pal.toLowerCase()); return G.enIng(w, u.v); }
  return null;
}

/* ----- Presentación y corrección ----- */
const huecoHTML = (q) => plano(esc(q)).replace(/_{3}/g, '<span class="hueco" aria-label="espacio en blanco"></span>');
const guiaHTML = (g) => html`${g.bloques.map((b) => b.k === 'p' ? html`<p>${b.t}</p>` : b.k === 'x' ? html`<div class="ejemplo">${altavoz(b.en, 'Escuchar el ejemplo')}<div><b lang="en">${b.en}</b><span>${b.es}</span></div></div>` : html`<div class="tabla"><table><thead><tr>${b.cab.map((c) => html`<th scope="col">${c || crudo('<span class="solo-lector">Caso</span>')}</th>`)}</tr></thead><tbody>${b.filas.map((f) => html`<tr>${f.map((c, i) => i ? html`<td>${c}</td>` : html`<th scope="row">${c}</th>`)}</tr>`)}</tbody></table></div>`)}
  <h3>Errores frecuentes</h3>${g.errores.map((e) => html`<div class="fallo"><p class="mal">${ico('x')}<span lang="en">${e.mal}</span></p><p class="bien">${ico('check')}<span lang="en">${e.bien}</span></p><p class="por">${e.por}</p></div>`)}`;
const textoHTML = (ps) => ps.map((p) => html`<p lang="en">${crudo(p.split(/([A-Za-z]+(?:['’][A-Za-z]+)*)/).map((w, i) => i % 2 ? `<span class="pal" data-pal="${esc(w)}">${esc(w)}</span>` : esc(w)).join(''))}</p>`);
const burbuja = (dentro, di) => html`<div class="habla-cam"><div class="globo">${dentro}</div>${di ? html`<button type="button" class="cam-voz" data-di="${di}" aria-label="Escuchar la pronunciación">${camaron('')}<span class="ondas" aria-hidden="true"><i></i><i></i><i></i></span></button>` : html`<span class="cam-voz">${camaron('')}</span>`}</div>`;
const oidoHTML = (di) => html`<div class="oido"><button type="button" class="cam-voz grande" data-di="${di}" aria-label="Escuchar">${camaron('')}<span class="ondas" aria-hidden="true"><i></i><i></i><i></i></span></button>
  <div class="oido-b"><button type="button" class="btn suave" data-di="${di}">${ico('volume-2')} Escuchar</button><button type="button" class="btn suave" data-di="${di}" data-lento="1">${ico('turtle')} Más despacio</button></div></div>`;

const TIPOS = {
  ficha: {
    pinta(ex, el) {
      const [w] = palabraObj(ex.en.toLowerCase());
      pinta(el, html`<h1 class="ej-t">Palabra nueva</h1>${burbuja(html`<b class="grande" lang="en">${w.en}</b><span>${w.es}</span><small>${CLASES[w.cl]}</small>`, w.en)}
        <div class="ejemplo suelto">${altavoz(w.f.todo, 'Escuchar el ejemplo')}<div><b lang="en">${w.f.a}<mark>${w.f.m}</mark>${w.f.z}</b><span>${w.fes}</span></div></div>`);
      if (hayTTS()) di(w.en, { el: $('.cam-voz', el) });
    },
  },
  guia: { pinta(ex, el) { const u = unidad(ex.u); pinta(el, html`<article class="guia"><h1>${u.g.titulo}</h1>${guiaHTML(u.g)}</article>`); } },
  texto: {
    pinta(ex, el) {
      const r = unidad(ex.u).r;
      pinta(el, html`<article class="lectura"><div class="lectura-cab"><h1 lang="en">${r.titulo}</h1><button type="button" class="btn suave" data-leer="1">${ico('volume-2')} Escuchar el texto</button></div><p class="ayuda">Toca cualquier palabra para ver su traducción.</p>${textoHTML(r.parrafos)}</article>`);
      $('[data-leer]', el).onclick = async (e) => { const b = e.currentTarget; if (b.dataset.on) { delete b.dataset.on; calla(); return; } b.dataset.on = 1; for (const p of r.parrafos) { if (!b.dataset.on || !b.isConnected) break; if (!await di(p)) break; } delete b.dataset.on; };
    },
  },
  mc: {
    pinta(ex, el, listo) {
      const op = baraja(ex.op.map((t, i) => ({ t, i })));
      const ti = TITULO_EJ[ex.ti] || TITULO_EJ.mc;
      const lang = ex.ti === 'enIng' ? 'es' : 'en';
      pinta(el, html`<h1 class="ej-t">${ti}</h1>${ex.pas ? html`<details class="pasaje"><summary>${ico('book-open')} Ver el texto</summary><div class="lectura">${textoHTML(ex.pas.split('\n'))}</div></details>` : ''}
        ${ex.oido ? oidoHTML(ex.di) : ex.q ? ex.di ? burbuja(html`<b class="${ex.ti === 'sig' ? 'grande' : ''}" lang="en">${ex.q}</b>`, ex.di) : html`<p class="pregunta" lang="${lang}">${crudo(huecoHTML(ex.q))}</p>` : ''}${ex.es && !ex.oido ? html`<p class="trad">${ex.es}</p>` : ''}
        <div class="opciones" role="radiogroup" aria-label="Opciones">${op.map((o, n) => html`<button type="button" class="op" role="radio" aria-checked="false" data-i="${o.i}" lang="${ex.ing ? 'en' : 'es'}"><kbd>${n + 1}</kbd><span>${o.t}</span></button>`)}</div>`);
      $$('.op', el).forEach((b) => b.onclick = () => {
        if (el.dataset.fin) return;
        $$('.op', el).forEach((x) => x.setAttribute('aria-checked', x === b)); son.toca(); listo(+b.dataset.i);
        if (ex.ing && !ex.oido && ex.ti !== 'bien' && hayTTS() && E.p?.cfg.sonido && ex.op[b.dataset.i].length < 60) di(ex.op[b.dataset.i]);
      });
      if (ex.oido || ex.ti === 'resp') di(ex.di, { el: $('.cam-voz', el) });
    },
    corrige(ex, v) { const t = ex.op[v]; return { ok: v === 0, sol: ex.op[0], notas: [v !== 0 && ex.notas?.[t] || (v === 0 && ex.ti === 'resp' ? '' : ex.exp)].filter(Boolean) }; },
    cierra(ex, el, v) { $$('.op', el).forEach((b) => { b.disabled = true; if (+b.dataset.i === 0) b.classList.add('buena'); else if (+b.dataset.i === v) b.classList.add('mala'); }); },
  },
  banco: {
    pinta(ex, el, listo) {
      pinta(el, html`<h1 class="ej-t">${TITULO_EJ.banco}</h1>${burbuja(html`<b>${ex.es}</b>`)}<div class="renglon" aria-label="Tu respuesta" aria-live="polite"></div><div class="fichas">${ex.fichas.map((f, i) => html`<button type="button" class="ficha" data-i="${i}" lang="en">${f}</button>`)}</div>`);
      const ren = $('.renglon', el), l = [];
      const act = () => { pinta(ren, l.map((i) => html`<button type="button" class="ficha" data-q="${i}" lang="en" aria-label="Quitar ${ex.fichas[i]}">${ex.fichas[i]}</button>`)); $$('.fichas .ficha', el).forEach((b) => { b.disabled = l.includes(+b.dataset.i); }); listo(l.length ? l.map((i) => ex.fichas[i]).join(' ') : null); };
      $('.fichas', el).onclick = (e) => { const b = e.target.closest('.ficha'); if (!b || el.dataset.fin) return; l.push(+b.dataset.i); son.toca(); act(); };
      ren.onclick = (e) => { const b = e.target.closest('.ficha'); if (!b || el.dataset.fin) return; l.splice(l.indexOf(+b.dataset.q), 1); act(); };
    },
    corrige: (ex, v) => corrigeTexto(ex, v),
  },
  escribe: {
    pinta(ex, el, listo) {
      const una = ex.ti === 'palabra' || ex.ti === 'cloze';
      pinta(el, html`<h1 class="ej-t">${TITULO_EJ[ex.ti] || TITULO_EJ.escribe}</h1>${ex.ti === 'cloze' ? html`<p class="pregunta" lang="en">${ex.a}<span class="hueco"></span>${ex.z}</p><p class="trad">${ex.es}</p>` : burbuja(html`<b>${ex.es}</b>`)}
        ${una ? html`<input id="resp" class="campo" type="text" lang="en" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Tu respuesta en inglés" placeholder="Escribe en inglés">` : html`<textarea id="resp" class="campo" rows="3" lang="en" autocomplete="off" autocapitalize="sentences" autocorrect="off" spellcheck="false" aria-label="Tu traducción al inglés" placeholder="Escribe en inglés"></textarea>`}
        ${ex.pista ? html`<button type="button" class="enlace" data-pista>${ico('info')} Dame una pista</button>` : ''}`);
      const c = $('#resp', el); c.oninput = () => listo(c.value.trim() || null);
      if (matchMedia('(hover: hover)').matches) c.focus();
      const p = $('[data-pista]', el); if (p) p.onclick = () => { p.outerHTML = plano(html`<p class="ayuda">${mayus(ex.pista)}.</p>`); };
    },
    corrige: (ex, v) => corrigeTexto(ex, v),
    cierra(ex, el) { $('#resp', el).readOnly = true; },
  },
  dicta: {
    pinta(ex, el, listo) {
      pinta(el, html`<h1 class="ej-t">${TITULO_EJ.dicta}</h1>${oidoHTML(ex.en)}<textarea id="resp" class="campo" rows="3" lang="en" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Escribe lo que escuchas" placeholder="Escribe en inglés"></textarea>`);
      const c = $('#resp', el); c.oninput = () => listo(c.value.trim() || null);
      if (matchMedia('(hover: hover)').matches) c.focus();
      di(ex.en, { el: $('.cam-voz', el) });
    },
    corrige(ex, v) { const r = corrigeTexto(ex, v); r.notas.push(`Significa: ${ex.es}`); return r; },
    cierra(ex, el) { $('#resp', el).readOnly = true; },
  },
  parejas: {
    pinta(ex, el, listo) {
      const a = baraja(ex.pares.map((p, i) => [p[0], i])), b = baraja(ex.pares.map((p, i) => [p[1], i]));
      const bot = (l, k) => l.map(([t, i]) => html`<button type="button" class="op par" data-l="${k}" data-i="${i}" lang="${k ? 'es' : 'en'}" aria-pressed="false"><span>${t}</span></button>`);
      pinta(el, html`<h1 class="ej-t">${TITULO_EJ.parejas}</h1><div class="parejas"><div>${bot(a, 0)}</div><div>${bot(b, 1)}</div></div>`);
      let sel = null, mal = 0, bien = 0;
      $('.parejas', el).onclick = (e) => {
        const x = e.target.closest('.par'); if (!x || x.disabled) return;
        if (x.dataset.l === '0' && E.p?.cfg.sonido && hayTTS()) di(x.textContent.trim());
        if (!sel || sel.dataset.l === x.dataset.l) { sel?.setAttribute('aria-pressed', 'false'); sel = sel === x ? null : x; sel?.setAttribute('aria-pressed', 'true'); return; }
        const y = sel; sel = null; y.setAttribute('aria-pressed', 'false');
        if (x.dataset.i === y.dataset.i) { [x, y].forEach((z) => { z.disabled = true; z.classList.add('buena'); }); son.toca(); if (++bien === ex.pares.length) listo(mal, true); } else { mal++; [x, y].forEach((z) => { z.classList.add('mala'); setTimeout(() => z.classList.remove('mala'), 450); }); }
      };
    },
    corrige: (ex, mal) => ({ ok: mal <= 1, notas: [mal ? `Tuviste ${plural(mal, 'intento fallido', 'intentos fallidos')}.${mal > 1 ? ' Vamos a repasarlas otra vez.' : ''}` : 'Todas a la primera.'] }),
  },
  habla: {
    pinta(ex, el, listo) {
      const rec = hayRec(), gr = !rec && hayGrab();
      pinta(el, html`<h1 class="ej-t">${TITULO_EJ.habla}</h1>${burbuja(html`<b class="frase" lang="en">${ex.en}</b><span>${ex.es}</span>`, ex.en)}
        <div class="micro">${rec || gr ? html`<button type="button" class="mic" data-mic aria-label="${rec ? 'Hablar' : 'Grabar mi voz'}">${ico('mic')}</button><p class="mic-t" aria-live="polite">${rec ? 'Toca el micrófono y lee la frase' : 'Toca para grabarte y comparar'}</p>` : html`<p class="mic-t">Escucha la frase, repítela en voz alta y evalúa cómo te salió.</p>`}<div class="auto" ${rec ? 'hidden' : ''}></div></div>`);
      const m = $('[data-mic]', el), t = $('.mic-t', el), au = $('.auto', el);
      const propia = (url) => {
        au.hidden = false;
        pinta(au, html`${url ? html`<div class="oido-b"><button type="button" class="btn suave" data-di="${ex.en}">${ico('volume-2')} Modelo</button><button type="button" class="btn suave" data-mia>${ico('play')} Mi voz</button></div>` : ''}<p>¿Cómo te salió?</p><div class="oido-b"><button type="button" class="btn suave" data-v="0">Necesito practicar</button><button type="button" class="btn suave" data-v="1">Me salió bien</button></div>`);
        if (url) $('[data-mia]', au).onclick = () => new Audio(url).play();
        $$('[data-v]', au).forEach((b) => b.onclick = () => listo({ propia: +b.dataset.v }, true));
      };
      if (!rec) propia();
      let ses = null, gra = null;
      if (m) m.onclick = async () => {
        if (el.dataset.fin) return;
        calla();
        if (!rec) {
          if (gra) { const b = await gra.para(); gra = null; m.classList.remove('graba'); t.textContent = 'Compara tu voz con el modelo'; propia(URL.createObjectURL(b)); return; }
          try { gra = await graba(); m.classList.add('graba'); t.textContent = 'Grabando. Toca otra vez para terminar'; } catch { t.textContent = 'No hay acceso al micrófono. Repite en voz alta y evalúate.'; m.hidden = true; }
          return;
        }
        if (ses) { ses.para(); return; }
        if (!E.p.cfg.avisoVoz) {
          const si = await confirma('Reconocimiento de voz', 'Esta función pertenece a tu navegador. Según cuál uses, puede enviar el audio a los servidores de su fabricante (Google o Apple) y necesitar conexión. Lumennk no recibe ni guarda tu voz. Si prefieres no usarla, puedes evaluarte tú.', 'Usar mi micrófono', 'Evaluarme yo');
          if (!si) { propia(); return; }
          E.p.cfg.avisoVoz = true; guarda();
        }
        try {
          ses = escucha((x) => { t.textContent = x; }); m.classList.add('graba'); t.textContent = 'Te escucho…';
          const alts = await ses.promesa, obj = palabrasDe(formas(ex.en)[0]);
          const mejor = alts.map((a) => { const f = formas(a).map((x) => ({ a, ...alinea(palabrasDe(x), obj) })); return f.sort((x, y) => y.comunes - x.comunes)[0]; }).sort((x, y) => y.comunes - x.comunes)[0];
          listo({ oido: mejor.a, nota: pct(mejor.comunes, obj.length), falta: mejor.s.filter(([k]) => k === '+').map(([, w]) => w) }, true);
        } catch (e) {
          if (e.message === 'no-speech' || e.message === 'aborted') t.textContent = 'No te escuché. Acércate al micrófono y vuelve a intentarlo.';
          else { t.textContent = e.message === 'not-allowed' ? 'El micrófono está bloqueado. Actívalo en tu navegador o evalúate tú.' : 'El reconocimiento de voz no está disponible ahora. Repite en voz alta y evalúate.'; propia(); }
        } finally { ses = null; m.classList.remove('graba'); }
      };
      if (hayTTS()) di(ex.en, { el: $('.cam-voz', el) });
    },
    corrige(ex, v) {
      if (v.propia !== undefined) return { ok: !!v.propia, libre: true, notas: [v.propia ? 'Bien. Repite la frase una vez más sin leerla.' : 'La volverás a ver al final. Escúchala despacio y por partes.'] };
      return { ok: v.nota >= 75, sol: v.nota >= 75 ? '' : ex.en, notas: [`El navegador entendió: «${v.oido}» (${v.nota} %).`, ...(v.falta.length ? [`Practica: ${v.falta.map((w) => `«${w}»`).join(', ')}.`] : [])] };
    },
  },
};
function corrigeTexto(ex, v) {
  const b = [ex.en, ...(ex.alt || [])];
  // Una palabra suelta admite cualquier sinónimo del diccionario con la misma traducción.
  if (ex.ti === 'palabra') for (const d of DIC.values()) if (d.en !== ex.en && ex.es.split('; ').some((t) => d.es.split('; ').includes(t))) b.push(d.en);
  const r = compara(v, b);
  if (r.ok) return { ok: true, sol: r.casi ? ex.en : '', notas: [r.casi, ex.t === 'escribe' && ex.exp].filter(Boolean) };
  const d = explicaDif(v, ex.ti === 'palabra' || ex.ti === 'cloze' ? [ex.en] : b);
  return { ok: false, sol: d.sol, notas: ex.ti === 'palabra' || ex.ti === 'cloze' ? [ex.exp].filter(Boolean) : d.notas };
}
