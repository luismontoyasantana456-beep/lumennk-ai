/* ---------- Sesión: lecciones, prácticas y exámenes ---------- */
let S = null;
/** ses: { titulo, exs, examen, nota (mínimo %), alTerminar(res), ic, mas(res) } */
function empieza(ses) {
  if (!ses.exs.length) { aviso('Todavía no hay ejercicios para esta práctica.'); return; }
  if (!hayTTS()) ses.exs = ses.exs.map((x) => esOido(x) ? sinSonido(x) : x).filter(Boolean);
  S = { ...ses, cola: ses.exs.map((ex) => ({ ex, primera: true })), i: 0, bien: 0, notas: 0, fallos: [], t0: Date.now(), aciertos: [], porHab: {} };
  document.body.classList.add('en-sesion');
  if (location.hash !== '#leccion') location.hash = 'leccion';
  pinta($('#sesion'), html`<header class="ses-cab"><button type="button" class="icono" data-a="salir" aria-label="Salir">${ico('x')}</button><div class="barra" role="progressbar" aria-label="Avance" aria-valuemin="0" aria-valuemax="100"><i></i></div><span class="ses-n"></span></header><main class="ses-cuerpo" id="ej" tabindex="-1"></main><footer class="ses-pie"></footer>`);
  $('#sesion').hidden = false;
  muestra();
}
function barra() {
  const p = pct(S.i, S.cola.length), b = $('.barra', $('#sesion'));
  b.setAttribute('aria-valuenow', p); $('i', b).style.width = p + '%';
  $('.ses-n').textContent = S.examen ? `${Math.min(S.i + 1, S.cola.length)} de ${S.cola.length}` : '';
}
function muestra() {
  calla();
  if (S.i >= S.cola.length) {
    const mas = S.mas?.(S);
    if (mas?.length) S.cola.push(...mas.map((ex) => ({ ex, primera: true }))); else return termina();
  }
  barra();
  const it = S.cola[S.i], ex = it.ex, T = TIPOS[ex.t], pie = $('.ses-pie');
  const nuevo = document.createElement('main'); nuevo.className = 'ses-cuerpo entra'; nuevo.id = 'ej'; nuevo.tabIndex = -1; $('#ej').replaceWith(nuevo);
  const el = document.createElement('div'); el.className = 'ej ej-' + ex.t; nuevo.append(el);
  let val = null;
  pie.className = 'ses-pie';
  const sinN = !puntua(ex), alt = !sinN && (esOido(ex) || ex.t === 'habla');
  pinta(pie, html`<div class="pie-in">${alt ? html`<button type="button" class="enlace" data-omite>${ex.t === 'habla' ? 'Ahora no puedo hablar' : 'Ahora no puedo escuchar'}</button>` : S.nose ? html`<button type="button" class="enlace" data-nose>No lo sé</button>` : html`<span></span>`}<button type="button" class="btn grande" id="sigue" ${sinN ? '' : 'disabled'}>${sinN ? (ex.t === 'texto' ? 'Ir a las preguntas' : ex.t === 'guia' ? 'Practicar' : 'Continuar') : 'Comprobar'}</button></div>`);
  const btn = $('#sigue');
  const avanza = () => { S.i++; muestra(); };
  const comprueba = () => {
    el.dataset.fin = 1;
    const r = val === undefined ? { ok: false, sol: ex.op[0], notas: [ex.exp] } : T.corrige(ex, val);
    if (!S.examen || S.vivo) T.cierra?.(ex, el, val);
    registra(it, r, val);
    if (S.examen && !S.vivo) return avanza();
    (r.ok ? son.bien : son.mal)();
    pie.className = 'ses-pie ' + (r.ok ? 'pie-bien' : 'pie-mal');
    const audio = r.sol || (ex.en && ex.t !== 'parejas' ? ex.en : ex.ing ? ex.op[0] : '');
    pinta(pie, html`<div class="pie-in"><div class="veredicto" role="status">${ico(r.ok ? 'check' : 'x', 'sello')}<div><b>${r.ok ? (r.notas[0]?.startsWith('Cuidado') ? 'Casi perfecto' : uno(['¡Bien!', '¡Correcto!', '¡Eso es!', '¡Muy bien!'])) : r.libre ? 'Vamos a repetirla' : 'Todavía no'}</b>${!r.ok && r.sol ? html`<p>Respuesta: <strong lang="${ex.ing || ex.t !== 'mc' ? 'en' : 'es'}">${r.sol}</strong></p>` : ''}${r.notas.filter(Boolean).map((n) => html`<p>${n}</p>`)}</div>${audio && /[a-z]/i.test(audio) && (ex.t !== 'mc' || ex.ing) && hayTTS() ? altavoz(audio.replace('___', ''), 'Escuchar la respuesta') : ''}</div><button type="button" class="btn grande" id="sigue">Continuar</button></div>`);
    $('#sigue').onclick = avanza; $('#sigue').focus({ preventScroll: true });
  };
  btn.onclick = sinN ? avanza : comprueba;
  const om = $('[data-omite]', pie);
  if (om) om.onclick = () => { const f = ex.t === 'habla' ? (x) => x.t === 'habla' : esOido; for (let j = S.cola.length - 1; j >= S.i; j--) if (f(S.cola[j].ex)) { const c = sinSonido(S.cola[j].ex); if (c) S.cola[j] = { ...S.cola[j], ex: c }; else S.cola.splice(j, 1); } aviso('Cambiamos esos ejercicios por otros escritos en esta sesión.'); muestra(); };
  const ns = $('[data-nose]', pie); if (ns) ns.onclick = () => { val = undefined; comprueba(); };
  try {
    T.pinta(ex, el, (v, ya) => { val = v; btn.disabled = v === null; if (ya) comprueba(); });
  } catch (e) { console.error(e); S.cola.splice(S.i, 1); return muestra(); }
  if (!el.contains(document.activeElement)) nuevo.focus({ preventScroll: true });
  nuevo.scrollTop = 0; scrollTo(0, 0);
}
const claveEx = (ex) => [ex.t, ex.ti, ex.pal, ex.q, ex.en, ex.op?.[0]].join('|').slice(0, 300);
function registra(it, r, val) {
  const { ex } = it;
  if (it.primera) {
    S.notas++; if (r.ok) S.bien++;
    const h = E.p.hab[ex.hab || 'gramatica'] ??= { ok: 0, t: 0 }; h.t++; if (r.ok) h.ok++;
    if (r.ok) suma('ok'); suma('ej');
    if (esOido(ex)) suma('escucha'); if (ex.t === 'habla') suma('habla');
    if (ex.pal && S.repaso !== false) { repasa(ex.pal, r.ok); if (S.repaso) suma('rep'); }
    if (ex.niv) { const n = S.porHab[ex.niv] ??= { ok: 0, t: 0 }; n.t++; if (r.ok) n.ok++; }
    S.aciertos.push({ ex, ok: r.ok, sol: r.sol, notas: r.notas, val });
    const k = claveEx(ex), i = E.p.err.findIndex((e) => e.k === k);
    if (!r.ok && !r.libre && ex.t !== 'parejas' && !S.sinErr) { const { nota, ...limpio } = ex; if (i >= 0) { E.p.err[i].n = (E.p.err[i].n || 1) + 1; E.p.err[i].f = Date.now(); } else { E.p.err.unshift({ k, ex: limpio, n: 1, f: Date.now() }); E.p.err.length = Math.min(200, E.p.err.length); } } else if (r.ok && i >= 0) { E.p.err.splice(i, 1); suma('errOk'); }
    if (ex.t === 'parejas' && S.repaso !== false) for (const [en] of ex.pares) if (!E.p.pal[en.toLowerCase()]) repasa(en, true);
    guarda();
  }
  // En las lecciones, lo que falla vuelve al final hasta que salga bien.
  if (!r.ok && !S.examen && !S.sinRepetir) S.cola.push({ ex: ex.t === 'banco' ? { ...ex, fichas: baraja(ex.fichas) } : ex, primera: false });
}
async function pideSalir() {
  const avance = S && S.i > 0;
  if (!avance || await confirma('¿Salir de la actividad?', 'Perderás el avance de esta actividad. Lo que ya completaste antes sigue guardado.', 'Salir', 'Seguir aquí')) { cierraSesion(); ve(S0.vuelta || 'aprender'); return true; }
  return false;
}
const S0 = { vuelta: 'aprender' };
function cierraSesion() { calla(); S = null; document.body.classList.remove('en-sesion'); $('#sesion').hidden = true; $('#sesion').innerHTML = ''; }
function termina() {
  const s = S, res = { bien: s.bien, total: s.notas, ac: s.notas ? pct(s.bien, s.notas) : 100, seg: (Date.now() - s.t0) / 1000, aciertos: s.aciertos, porHab: s.porHab, ses: s };
  s.alTerminar(res);
}

/** Pantalla de resultado común. */
function resultado({ titulo, texto, ok = true, res, premio, xp, perlas, extra = '', acciones }) {
  S = null;
  (ok ? son.fin : son.mal)();
  if (premio?.sube) setTimeout(son.nivel, 900);
  const malas = res?.aciertos?.filter((a) => !a.ok) || [];
  document.body.classList.add('en-sesion'); $('#sesion').hidden = false;
  pinta($('#sesion'), html`<main class="fin ${ok ? '' : 'fin-no'}" id="ej" tabindex="-1"><div class="fin-in"><div class="fin-cam ${ok ? 'toca-fin' : ''}">${ok ? html`<span class="notas" aria-hidden="true">${[0, 1, 2, 3, 4].map((i) => html`<i style="--i:${i}"></i>`)}</span>` : ''}${camaron('')}</div><h1>${titulo}</h1><p>${texto}</p>
    <dl class="marcas">${xp ? html`<div><dt>XP</dt><dd>+${xp}</dd></div>` : ''}${perlas ? html`<div><dt>Perlas</dt><dd>+${perlas}</dd></div>` : ''}${res?.total ? html`<div><dt>Aciertos</dt><dd>${res.ac} %</dd></div>` : ''}${res ? html`<div><dt>Tiempo</dt><dd>${minutos(res.seg)}</dd></div>` : ''}</dl>
    ${premio ? html`<ul class="novedades">${premio.racha ? html`<li>${ico('flame')} Racha de ${plural(E.p.racha.n, 'día')}</li>` : ''}${premio.sube ? html`<li>${ico('zap')} Subiste al nivel ${premio.sube}: ${tituloDe(premio.sube)}</li>` : ''}${premio.nuevos.map((l) => html`<li>${ico('award')} Logro conseguido: ${l.t} (+${PREMIO_LOGRO} perlas)</li>`)}</ul>` : ''}${extra}
    ${malas.length ? html`<details class="repaso-fin"><summary>Revisar ${plural(malas.length, 'error', 'errores')}</summary>${malas.map((m) => tarjetaError(m.ex, m.sol, m.notas))}</details>` : ''}
    <div class="anuncio" data-espacio="resultado" hidden></div>
    <div class="fin-b">${acciones.map(([t, f, c], i) => html`<button type="button" class="${c || 'btn grande'}" data-n="${i}">${t}</button>`)}</div></div></main>`);
  $$('.fin-b button').forEach((b) => b.onclick = () => { cierraSesion(); acciones[b.dataset.n][1](); });
  LumennkAds.pinta();
  $('#ej').focus();
}
const enunciado = (ex) => ex.q ? ex.q.replace('___', '____') : ex.ti === 'cloze' ? `${ex.a}____${ex.z}` : ex.es || ex.en || TITULO_EJ[ex.ti];
const tarjetaError = (ex, sol, notas) => html`<div class="error-t"><p class="error-q">${enunciado(ex)}</p><p class="error-s">${ico('check')}<strong>${sol || ex.op?.[0] || ex.en}</strong></p>${(notas || [ex.exp]).filter(Boolean).slice(0, 3).map((n) => html`<p class="por">${n}</p>`)}</div>`;

/* ---------- Tipos de actividad ---------- */
function abreLeccion(u, k) {
  if (!parteAbierta(u, k)) { aviso(unidadAbierta(u) ? 'Completa antes la lección anterior.' : 'Aprueba el examen de la unidad anterior para abrir esta.', 'lock'); return; }
  S0.vuelta = 'aprender';
  if (k === 'd') return abreDialogo(u);
  if (k === 'w') return abreEscritura(u);
  const p = PARTES.find((x) => x.k === k);
  if (k === 'ex') return empieza({ titulo: `Examen: ${u.titulo}`, exs: baraja(examenUnidad(u)), examen: true, nota: 80, alTerminar: (r) => finLeccion(u, p, r) });
  empieza({ titulo: `${u.titulo}: ${p.largo}`, exs: ejerciciosDe(u, k), alTerminar: (r) => finLeccion(u, p, r) });
}
function finLeccion(u, p, r) {
  const c = clave(u, p.k), antes = E.p.lec[c], ex = p.k === 'ex', ok = !ex || r.ac >= 80, nueva = ex ? !antes?.ok : !antes;
  if (ok || ex) E.p.lec[c] = { n: (antes?.n || 0) + 1, ac: Math.max(antes?.ac || 0, r.ac), f: Date.now(), ...(ex ? { ok: ok || !!antes?.ok } : {}) };
  const perf = r.ac === 100 && r.total >= 4;
  const xp = ex ? (ok ? (nueva ? 30 : 12) : 5) : (nueva ? 12 : 6) + (perf ? 5 : 0), perlas = ok ? (nueva ? (ex ? 20 : 5) : 1) + (perf ? 3 : 0) : 0;
  if (ok) suma('lec'); if (perf) suma('perf');
  const nivOk = ex && ok && deNivel(u.nivel).every((x) => hecha(x, 'ex'));
  if (nivOk) abreNivelSiguiente(u.nivel);
  const premio = premia({ xp, perlas, titulo: `${u.nivel}, ${u.titulo}: ${p.nombre}`, ac: r.ac, ic: p.icono, seg: r.seg });
  const sig = siguiente(u.nivel);
  resultado({
    titulo: ex ? (ok ? '¡Unidad aprobada!' : 'Aún no llegas al 80 %') : perf ? '¡Sin un solo error!' : '¡Lección completa!',
    texto: ex ? (ok ? `Dominas «${u.titulo}».${nivOk ? ` Completaste todas las unidades de ${u.nivel}.` : ''}` : 'Revisa tus errores, repasa la gramática y vuelve a intentarlo cuando quieras.') : `${u.titulo}: ${p.largo.toLowerCase()}.`,
    ok, res: r, premio, xp, perlas,
    acciones: [ok && sig ? [`Siguiente: ${sig.p.nombre}`, () => abreLeccion(sig.u, sig.p.k)] : ok ? ['Continuar', () => ve('aprender')] : ['Intentar de nuevo', () => abreLeccion(u, 'ex')], ['Volver al inicio', () => ve('aprender'), 'btn suave grande']],
  });
}
function abreNivelSiguiente(n) { const i = NIVELES.findIndex((x) => x.id === n), s = NIVELES[i + 1]; if (s && !E.p.abiertos.includes(s.id)) { E.p.abiertos.push(s.id); return s.id; } return ''; }

/* Práctica genérica */
function practica(titulo, exs, o = {}) {
  S0.vuelta = 'practicar';
  empieza({ titulo, exs, ...o, alTerminar: (r) => {
    const perf = r.ac === 100 && r.total >= 5, xp = Math.min(20, r.bien + (perf ? 5 : 0)), perlas = r.bien >= 5 ? 2 + (perf ? 2 : 0) : 0;
    if (perf) suma('perf');
    const premio = premia({ xp, perlas, titulo, ac: r.ac, ic: o.ic || 'dumbbell', seg: r.seg });
    resultado({ titulo: perf ? '¡Práctica perfecta!' : 'Práctica terminada', texto: titulo, res: r, premio, xp, perlas, acciones: [['Otra ronda', () => ACC[o.otra] ? ACC[o.otra]() : ve('practicar')], ['Volver a Practicar', () => ve('practicar'), 'btn suave grande']] });
  } });
}

/* Diálogo interactivo */
function abreDialogo(u) {
  const d = u.d, t0 = Date.now(); let i = 0, bien = 0, turnos = 0, falloAqui = false, trad = false;
  S = { i: 0, cola: [] }; document.body.classList.add('en-sesion'); location.hash = 'leccion'; $('#sesion').hidden = false;
  pinta($('#sesion'), html`<header class="ses-cab"><button type="button" class="icono" data-a="salir" aria-label="Salir">${ico('x')}</button><div class="chat-t"><b>${d.titulo}</b><span>Conversas con ${d.quien}</span></div><button type="button" class="icono" id="trad" aria-pressed="false" aria-label="Mostrar traducciones">${ico('languages')}</button></header><main class="ses-cuerpo chat" id="ej" tabindex="-1"><div class="chat-l" aria-live="polite"></div></main><footer class="ses-pie chat-pie"></footer>`);
  const l = $('.chat-l'), pie = $('.ses-pie');
  $('#trad').onclick = (e) => { trad = !trad; e.currentTarget.setAttribute('aria-pressed', trad); l.classList.toggle('con-trad', trad); };
  const msj = (en, es, mia) => { l.insertAdjacentHTML('beforeend', plano(html`<div class="msj ${mia ? 'mia' : ''}">${mia ? '' : html`<span class="msj-a" aria-hidden="true">${d.quien.replace(/^(Dra?|Sra?|Prof)\. /, '')[0]}</span>`}<div class="msj-g"><p lang="en">${en}</p><p class="msj-es">${es}</p></div>${altavoz(en)}</div>`)); $('#ej').scrollTo({ top: 1e6, behavior: 'smooth' }); };
  const paso = async () => {
    const p = d.pasos[i]; S.i = i; falloAqui = false;
    msj(p.en, p.es);
    if (hayTTS()) di(p.en, { otra: true });
    if (!p.op.length) { pinta(pie, html`<div class="pie-in"><span></span><button type="button" class="btn grande" id="sigue">Terminar</button></div>`); $('#sigue').onclick = fin; return; }
    turnos++;
    pinta(pie, html`<div class="respuestas"><p>Elige tu respuesta</p>${baraja(p.op.map((o, n) => ({ ...o, n }))).map((o, n) => html`<button type="button" class="op" data-n="${o.n}" lang="en"><kbd>${n + 1}</kbd><span>${o.en}</span></button>`)}<div class="chat-nota" role="status"></div></div>`);
    $$('.op', pie).forEach((b) => b.onclick = () => {
      const o = p.op[b.dataset.n];
      if (o.ok) {
        son.bien(); if (!falloAqui) bien++;
        const h = E.p.hab.conversacion ??= { ok: 0, t: 0 }; h.t++; if (!falloAqui) { h.ok++; suma('ok'); }
        msj(o.en, o.nota, true); i++; pie.innerHTML = '';
        const sigue = () => { if (S && $('.chat-l') === l) paso(); };
        if (hayTTS()) { let ya = false; const f = () => { if (!ya) { ya = true; sigue(); } }; di(o.en).then(() => setTimeout(f, 300)); setTimeout(f, 6000); } else setTimeout(sigue, 700);
      } else { son.mal(); falloAqui = true; b.disabled = true; b.classList.add('mala'); pinta($('.chat-nota', pie), html`${ico('info')}<span>${o.nota}</span>`); }
    });
  };
  const fin = () => { suma('dial'); finLeccion(u, PARTES[5], { bien, total: turnos, ac: pct(bien, turnos), seg: (Date.now() - t0) / 1000, aciertos: [] }); };
  paso();
}

/* Escritura con revisión por reglas */
function abreEscritura(u) {
  const w = u.w, t0 = Date.now(), k = u.id;
  S = { i: 0, cola: [] }; document.body.classList.add('en-sesion'); location.hash = 'leccion'; $('#sesion').hidden = false;
  pinta($('#sesion'), html`<header class="ses-cab"><button type="button" class="icono" data-a="salir" aria-label="Salir">${ico('x')}</button><div class="chat-t"><b>Escritura</b><span>${u.titulo}</span></div></header>
    <main class="ses-cuerpo" id="ej" tabindex="-1"><div class="ej escritura"><h1>${w.consigna}</h1><p class="ayuda">Escribe en inglés, al menos ${w.min} palabras. Tu borrador se guarda solo.</p>
    <textarea class="campo" id="texto" rows="9" lang="en" spellcheck="true" aria-label="Tu texto en inglés">${E.p.textos[k] || ''}</textarea>
    <ul class="requisitos"><li data-min><span>${ico('check')}</span><span class="rq"></span></li>${w.req.map((r, i) => html`<li data-r="${i}"><span>${ico('check')}</span><span>${r.t}</span></li>`)}</ul><div id="revision"></div></div></main>
    <footer class="ses-pie"><div class="pie-in"><button type="button" class="btn suave grande" id="revisa">Revisar mi texto</button><button type="button" class="btn grande" id="sigue" disabled>Terminar</button></div></footer>`);
  const c = $('#texto'); let ok = 0, revisado = false, g;
  const mide = () => {
    const n = cuentaPal(c.value), t = c.value.replace(/’/g, "'"); $('.rq').textContent = `${n} de ${w.min} palabras`; $('[data-min]').classList.toggle('si', n >= w.min);
    ok = w.req.filter((r, i) => { const s = n > 3 && new RegExp(r.re, 'i').test(t); $(`[data-r="${i}"]`).classList.toggle('si', s); return s; }).length;
    $('#sigue').disabled = n < w.min || !revisado;
  };
  c.oninput = () => { S && (S.i = 1); mide(); clearTimeout(g); g = setTimeout(() => { E.p.textos[k] = c.value.slice(0, 6000); guarda(); }, 400); };
  $('#revisa').onclick = () => {
    if (cuentaPal(c.value) < Math.min(10, w.min)) { aviso('Escribe un poco más antes de revisar.'); c.focus(); return; }
    revisado = true; mide(); pinta($('#revision'), html`${revisionHTML(c.value)}<details class="modelo"><summary>Ver un texto modelo</summary><p lang="en">${w.modelo}</p>${altavoz(w.modelo, 'Escuchar el modelo')}</details>`);
    $('#revision').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  $('#sigue').onclick = () => {
    E.p.textos[k] = c.value.slice(0, 6000); suma('texto');
    const h = E.p.hab.escritura ??= { ok: 0, t: 0 }; h.t += w.req.length; h.ok += ok;
    finLeccion(u, PARTES[7], { bien: ok, total: w.req.length, ac: pct(ok, w.req.length), seg: (Date.now() - t0) / 1000, aciertos: [] });
  };
  mide();
}
function revisionHTML(t) {
  const r = revisaTexto(t);
  return html`<section class="revision"><h2>${r.length ? plural(r.length, 'observación', 'observaciones') : 'No encontramos errores frecuentes'}</h2>${r.map((x) => html`<div class="obs"><p>${x.t ? html`<mark lang="en">${x.t}</mark>` : ''}<span class="obs-s">${ico('chevron-right')}<b>${x.sug}</b></span></p><p class="por">${x.por}</p></div>`)}
    <p class="ayuda">La revisión busca errores típicos de quien habla español mediante reglas fijas. No detecta todo: compara también con el modelo y lee tu texto en voz alta.</p></section>`;
}
