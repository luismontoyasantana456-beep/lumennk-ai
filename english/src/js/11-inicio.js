/* ---------- Acciones, navegación y arranque ---------- */
const unidadesVistas = () => { const l = UNIDADES.filter((u) => unidadAbierta(u) && (avanceUnidad(u) || u.nivel === E.p.nivel && u.n === 1)); return l.length ? l : [UNIDADES[0]]; };
const refresca = () => { const y = scrollY; pintaVista(); scrollTo(0, y); };

const ACC = {
  leccion: (b) => abreLeccion(unidad(b.dataset.u), b.dataset.k),
  nivel: (b) => { E.p.ver = b.dataset.n; guarda(); refresca(); $(`[data-a=nivel][data-n=${b.dataset.n}]`)?.focus(); },
  salir: () => pideSalir(),
  cobra: (b) => { const m = MISIONES.find((x) => x.id === b.dataset.m); if (!m || valMision(m) < m.n || E.p.mis.cobradas.includes(m.id)) return; E.p.mis.cobradas.push(m.id); E.p.perlas += 10; guarda(); son.bien(); aviso('Ganaste 10 perlas.', 'gift'); refresca(); },
  cofre: () => { const m = E.p.mis; if (m.cofre || !m.ids.every((i) => { const x = MISIONES.find((y) => y.id === i); return valMision(x) >= x.n; })) return; const faltan = m.ids.filter((i) => !m.cobradas.includes(i)).length * 10; m.cobradas = [...m.ids]; m.cofre = true; const n = 15 + Math.floor(Math.random() * 16); E.p.perlas += n + faltan; guarda(); son.nivel(); refresca(); dialogo({ titulo: 'Cofre del día', cuerpo: html`<div class="cofre">${camaron('')}<p>Encontraste <b>${n} perlas</b>${faltan ? `, más ${faltan} de tus misiones` : ''}.</p></div>` }); },
  'repasa-gram': (b) => { const u = unidad(b.dataset.u); practica(`Gramática: ${u.titulo}`, [...baraja(u.q).map((q) => G.gram(q)), ...toma(u.s, 3).map((s) => G.banco(s, u.s))], { ic: 'spell-check' }); },
  palabra: (b) => fichaPalabra(b.dataset.p),
  fav: (b) => { const k = b.dataset.p.toLowerCase(), f = E.p.favs; if (f[k]) delete f[k]; else f[k] = 1; b.setAttribute('aria-pressed', !!f[k]); guarda(); aviso(f[k] ? 'Palabra guardada.' : 'Palabra quitada de tus guardadas.', 'star'); if (V.sec === 'diccionario' && V.dic.f === 'fav') pinta($('#dic-l'), listaDic()); },
  filtro: (b) => { V.dic.f = b.dataset.f; V.dic.n = 60; $$('[data-a=filtro]').forEach((x) => x.setAttribute('aria-pressed', x === b)); pinta($('#dic-l'), listaDic()); },
  'mas-dic': () => { V.dic.n += 60; pinta($('#dic-l'), listaDic()); },
  'mas-hist': () => { V.hist = (V.hist || 8) + 20; refresca(); },

  repaso: () => { let l = pendientes(); if (l.length < 5) l = [...new Set([...l, ...Object.entries(E.p.pal).sort((a, b) => a[1].c - b[1].c || a[1].v - b[1].v).map(([k]) => k).filter((k) => DIC.has(k))])]; else l = baraja(l); l = l.slice(0, 15); practica('Repaso inteligente', l.map((k, i) => repasoDe(k, i)), { repaso: true, ic: 'refresh-cw', otra: 'repaso' }); },
  errores: () => practica('Cuaderno de errores', E.p.err.slice(0, 15).map((e) => e.ex.fichas ? { ...e.ex, fichas: baraja(e.ex.fichas) } : e.ex), { ic: 'list-checks', otra: 'errores' }),
  'p-escucha': () => practica('Dictado', toma(unidadesVistas().flatMap((u) => u.s), 10).map((s, i) => i < 3 ? G.oye(s, unidadesVistas().flatMap((u) => u.s)) : G.dicta(s)), { ic: 'headphones', otra: 'p-escucha' }),
  'p-habla': () => practica('Repite en voz alta', toma(unidadesVistas().flatMap((u) => u.s), 8).map(G.habla), { ic: 'mic', otra: 'p-habla' }),
  'p-banco': () => { const s = unidadesVistas().flatMap((u) => u.s); practica('Construye frases', toma(s, 10).map((x, i) => i % 3 === 2 ? G.escribe(x) : G.banco(x, s)), { ic: 'puzzle', otra: 'p-banco' }); },
  'p-gram': () => practica('Mezcla de gramática', toma(unidadesVistas().flatMap((u) => [...u.q.map((q) => G.gram(q)), ...u.g.errores.filter((e) => !/→|\/|\.\.\./.test(e.mal + e.bien)).map(G.bien)]), 15), { ic: 'spell-check', otra: 'p-gram' }),
  'p-verbos': () => practica('Verbos irregulares', toma(EXTRA.verbos.filter((v) => !v[1].includes('/')), 12).map(([b, p, pp, es], i) => {
    const part = i % 2, buena = part ? pp : p, falsas = [...new Set([part ? p : pp, b, b.replace(/e$/, '') + 'ed', b + 'en'])].filter((x) => x !== buena).slice(0, 3);
    return i % 3 === 2 ? { t: 'escribe', ti: 'cloze', a: `${b} → `, z: '', es: `${mayus(part ? 'participio' : 'pasado simple')} de «${es}»`, en: buena, alt: [], hab: 'gramatica', exp: `${b}, ${p}, ${pp}: ${es}.` } : mc({ ti: 'mc', q: `${b} (${part ? 'past participle' : 'past simple'})`, op: [buena, ...falsas], ing: true, hab: 'gramatica', exp: `${b}, ${p}, ${pp}: ${es}.` });
  }), { ic: 'history', otra: 'p-verbos' }),
  'p-falsos': () => practica('Falsos amigos', toma(EXTRA.falsos, 12).map(([en, es, no, bien]) => mc({ ti: 'sig', q: en, di: en, op: [es, no, ...toma(EXTRA.falsos.filter((x) => x[0] !== en), 2).map((x) => x[1])], hab: 'vocabulario', exp: `«${mayus(no)}» se dice «${bien.replaceAll('; ', ' / ')}».` })), { ic: 'eye', otra: 'p-falsos' }),
  'p-pares': () => practica('Pares parecidos', toma(EXTRA.pares, 12).map(([a, b, ea, eb, n]) => { const s = Math.random() < 0.5, x = s ? [a, b, ea] : [b, a, eb]; return mc({ ti: 'oyeP', q: '', oido: true, di: x[0], op: [x[0], x[1]], ing: true, hab: 'escucha', exp: `«${x[0]}» significa «${x[2]}». Diferencia: ${n}.` }); }), { ic: 'volume-2', otra: 'p-pares' }),
  'ir-verbos': () => ve('verbos'), 'ir-falsos': () => ve('falsos'), 'ir-sonidos': () => ve('sonidos'), 'ir-corrector': () => ve('corrector'),
  'revisa-libre': () => { const t = $('#libre').value; if (cuentaPal(t) < 3) { aviso('Escribe al menos una frase.'); return; } suma('texto'); E.p.textos.libre = t.slice(0, 6000); guarda(); pinta($('#rev-libre'), revisionHTML(t)); },
  'oye-libre': () => { const t = $('#libre').value.trim(); if (t) di(t); else aviso('Escribe algo para escucharlo.'); },
  contrarreloj,

  ubica: () => {
    S0.vuelta = V.sec === 'examenes' ? 'examenes' : 'aprender'; let n = 0, hechas = 0;
    const saca = (i) => toma(EXTRA.nivel.filter((q) => q[0] === NIVELES[i].id), 5).map(([, q, op, ]) => mc({ ti: 'hueco', q, op: op.split(';'), ing: true, hab: 'gramatica', exp: '' }));
    empieza({ titulo: 'Prueba de ubicación', exs: saca(0), examen: true, nose: true, sinErr: true, mas: (s) => { const ok = s.aciertos.slice(hechas).filter((a) => a.ok).length; hechas = s.aciertos.length; if (ok < 4) return []; n++; return n < 5 ? saca(n) : []; },
      alTerminar: (r) => {
        const i = Math.min(n, 4), nv = NIVELES[i];
        E.p.exam.ubica = { niv: i, ac: r.ac, f: Date.now() }; fijaNivel(nv.id);
        const premio = premia({ xp: 10, perlas: 5, titulo: `Prueba de ubicación: ${nv.id}`, ac: null, ic: 'target', seg: r.seg });
        resultado({ titulo: `Tu punto de partida: ${nv.id}`, texto: n >= 5 ? 'Superaste todos los niveles de la prueba. Te proponemos C1 para seguir puliendo tu inglés.' : `${nv.nombre}. ${nv.meta} Los niveles anteriores también quedan abiertos.`, res: { ...r, total: 0 }, premio, xp: 10, perlas: 5, acciones: [[`Empezar en ${nv.id}`, () => ve('aprender')]] });
      } });
  },
  'ex-nivel': async (b) => {
    const n = b.dataset.n;
    if (!await confirma(`Examen de nivel ${n}`, 'Unas 32 preguntas y 15 minutos. No verás si acertaste hasta el final. Se aprueba con 80 %.', 'Empezar el examen')) return;
    S0.vuelta = 'examenes';
    empieza({ titulo: `Examen ${n}`, exs: examenNivel(n), examen: true, alTerminar: (r) => {
      const a = E.p.exam[n], ok = r.ac >= 80, nueva = ok && !a?.ok; E.p.exam[n] = { ac: Math.max(a?.ac || 0, r.ac), ok: ok || !!a?.ok, f: nueva ? Date.now() : a?.f || Date.now() };
      const sig = ok ? abreNivelSiguiente(n) : '', xp = nueva ? 100 : ok ? 30 : 10, perlas = nueva ? 60 : ok ? 5 : 0; if (r.ac === 100) suma('perf');
      const premio = premia({ xp, perlas, titulo: `Examen de nivel ${n}`, ac: r.ac, ic: 'graduation-cap', seg: r.seg });
      resultado({ titulo: ok ? `¡Aprobaste ${n}!` : `Todavía no: necesitas 80 %`, texto: ok ? (sig ? `Se abrió el nivel ${sig}.` : 'Puedes descargar tu constancia en Exámenes.') : 'Mira qué temas fallaste y repásalos en tu cuaderno de errores.', ok, res: r, premio, xp, perlas, acciones: ok ? [['Ver mi constancia', () => { ve('examenes'); setTimeout(() => constancia(n), 80); }], ['Volver a Exámenes', () => ve('examenes'), 'btn suave grande']] : [['Volver a Exámenes', () => ve('examenes')]] });
    } });
  },
  general: async () => {
    if (!await confirma('Examen general', 'Son 50 preguntas, de A1 a C1, en unos 25 minutos. No verás las respuestas hasta el final.', 'Empezar el examen')) return;
    S0.vuelta = 'examenes';
    empieza({ titulo: 'Examen general', exs: examenGeneral(), examen: true, alTerminar: (r) => {
      E.p.exam.general = { ac: Math.max(E.p.exam.general?.ac || 0, r.ac), f: Date.now() };
      const premio = premia({ xp: 60, perlas: 15, titulo: 'Examen general', ac: r.ac, ic: 'graduation-cap', seg: r.seg }), dom = NIVELES.filter((n) => pct(r.porHab[n.id]?.ok || 0, r.porHab[n.id]?.t || 1) >= 70);
      let alto = ''; for (const n of NIVELES) { if (dom.includes(n)) alto = n.id; else break; }
      resultado({ titulo: `${r.ac} % de aciertos`, texto: alto ? `Demuestras un dominio sólido hasta ${alto}.` : 'Refuerza primero las bases de A1.', res: r, premio, xp: 60, perlas: 15, extra: html`<ul class="habs">${NIVELES.map((n) => { const x = r.porHab[n.id] || { ok: 0, t: 0 }; return html`<li><span>${n.id}</span>${barraMini(x.ok, x.t)}<b>${pct(x.ok, x.t)} %</b></li>`; })}</ul>`, acciones: [['Volver a Exámenes', () => ve('examenes')]] });
    } });
  },
  constancia: (b) => constancia(b.dataset.n),

  escudo: () => { if (E.p.perlas < 60 || E.p.racha.escudos >= 2) return; E.p.perlas -= 60; E.p.racha.escudos++; guarda(); son.bien(); aviso('Escudo listo para proteger tu racha.', 'shield'); refresca(); },
  piel: (b) => { const v = VARIANTES.find((x) => x.id === b.dataset.v), p = E.p; if (!p.comprado.includes(v.id)) { if (p.perlas < v.precio) return; p.perlas -= v.precio; p.comprado.push(v.id); son.nivel(); } p.avatar = v.id; guarda(); refresca(); },
  perfiles: async () => {
    const l = Object.values(E.raiz.perfiles);
    const v = await dialogo({ titulo: 'Perfiles', clase: 'perfiles-d', botones: [], cuerpo: html`${l.map((p) => html`<button class="perfil-b" value="${p.id}">${camaron('', p.avatar)}<span><b>${p.nombre}</b><small>Nivel ${nivelDe(p.xp)}, ${p.xp.toLocaleString('es')} XP</small></span>${p === E.p ? html`<em>En uso</em>` : ''}</button>`)}<button class="btn ancho" value="nuevo">${ico('user-plus')} Crear otro perfil</button>` });
    if (v === 'nuevo') bienvenida(1); else if (v && v !== E.p.id) { activa(v); ve('aprender'); aviso(`Hola, ${E.p.nombre}.`, 'user'); }
  },
  'cancela-nuevo': () => { document.body.classList.remove('sin-marco'); ve('perfil'); },
  exporta: () => { descarga(`lumennk-english-${sinTilde(E.p.nombre).replace(/[^a-z0-9]+/g, '-') || 'perfil'}-${fecha()}.json`, JSON.stringify({ app: APP.clave, v: 1, fecha: new Date().toISOString(), perfil: E.p }, null, 1), 'application/json'); aviso('Copia descargada. Guárdala en un lugar seguro.', 'download'); },
  importa: () => $('#archivo').click(),
  reinicia: async () => { if (!await confirma('¿Reiniciar tu progreso?', `Se borrarán las lecciones, el XP, las perlas y el historial de ${E.p.nombre}. Tus ajustes se conservan. No se puede deshacer.`, 'Reiniciar progreso', 'Cancelar', true)) return; const p = E.p, n = perfilNuevo(p.nombre, 'coral', p.meta); Object.assign(n, { id: p.id, cfg: p.cfg }); E.raiz.perfiles[p.id] = n; activa(p.id); ve('aprender'); aviso('Progreso reiniciado.'); },
  borra: async () => { if (!await confirma('¿Eliminar este perfil?', `Se borrará todo lo de ${E.p.nombre} en este dispositivo. No se puede deshacer.`, 'Eliminar perfil', 'Cancelar', true)) return; delete E.raiz.perfiles[E.p.id]; const s = Object.keys(E.raiz.perfiles)[0]; if (s) { activa(s); ve('aprender'); } else { E.raiz.activo = ''; E.p = null; guarda(); aplicaCfg(); bienvenida(); } },
};

/* Contrarreloj: un minuto de vocabulario */
function contrarreloj() {
  const pool = unidadesVistas().flatMap((u) => u.v), base = pool.length >= 14 ? pool : UNIDADES[0].v;
  S0.vuelta = 'practicar'; S = { i: 0, cola: [] }; document.body.classList.add('en-sesion'); location.hash = 'leccion'; $('#sesion').hidden = false;
  let pts = 0, mal = 0, fin = 0, id, act = null;
  pinta($('#sesion'), html`<header class="ses-cab"><button type="button" class="icono" data-a="salir" aria-label="Salir">${ico('x')}</button><div class="barra tiempo"><i style="width:100%"></i></div><span class="ses-n">60</span></header><main class="ses-cuerpo" id="ej" tabindex="-1"><div class="ej reloj"><p class="pts" aria-live="polite">0 aciertos</p><p class="pregunta grande" lang="en"></p><div class="opciones"></div></div></main>`);
  const el = $('#ej'), sig = () => {
    const w = uno(base.filter((x) => x !== act)); act = w; const op = baraja([w, ...otras(w, base, 2)]);
    $('.pregunta', el).textContent = w.en; pinta($('.opciones', el), op.map((o, i) => html`<button type="button" class="op" data-ok="${o === w ? 1 : ''}"><kbd>${i + 1}</kbd><span>${o.es}</span></button>`));
  };
  $('.opciones', el).onclick = (e) => { const b = e.target.closest('.op'); if (!b || !fin) return; const ok = !!b.dataset.ok; if (ok) { pts++; S.i = 1; son.toca(); } else { mal++; fin -= 3000; son.mal(); aviso(`${act.en}: ${act.es}`, 'x'); } repasa(act.en, ok); suma('ej'); if (ok) suma('ok'); $('.pts', el).textContent = plural(pts, 'acierto'); sig(); };
  const yo = S;
  const tic = () => {
    if (S !== yo) return clearInterval(id);
    const q = Math.max(0, fin - Date.now()); $('.barra i').style.width = q / 600 + '%'; $('.ses-n').textContent = Math.ceil(q / 1000);
    if (q > 0) return;
    clearInterval(id); const rec = pts > (E.p.cont.record || 0); if (rec) E.p.cont.record = pts;
    const xp = Math.min(20, pts), perlas = pts >= 8 ? 3 : 0, premio = premia({ xp, perlas, titulo: 'Contrarreloj', ac: pct(pts, pts + mal), ic: 'timer', seg: 60 });
    resultado({ titulo: plural(pts, 'acierto'), texto: rec && pts ? '¡Nuevo récord personal!' : `Tu récord es ${E.p.cont.record || 0}. Cada error resta 3 segundos.`, premio, xp, perlas, acciones: [['Jugar otra vez', contrarreloj], ['Volver a Practicar', () => ve('practicar'), 'btn suave grande']] });
  };
  sig(); fin = Date.now() + 60000; id = setInterval(tic, 100);
}

/* Constancia del examen de nivel, dibujada en el dispositivo */
async function constancia(n) {
  const r = E.p.exam[n]; if (!r?.ok) return;
  const N = NIVELES.find((x) => x.id === n), F = [...$('#estilos').textContent.matchAll(/@font-face\s*\{[^}]*\}/g)].map((m) => m[0]).join('');
  const t = (y, s, txt, f = 'Poppins', w = 600, c = '#17124A') => `<text x="600" y="${y}" text-anchor="middle" font-family="${f}, sans-serif" font-weight="${w}" font-size="${s}" fill="${c}">${esc(txt)}</text>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="850" viewBox="0 0 1200 850"><style>${F}</style><rect width="1200" height="850" fill="#F6F4FF"/><path d="M0 640Q300 560 620 640T1200 610V850H0Z" fill="#ECE7FF"/><rect x="0" y="0" width="1200" height="20" fill="#6A35E8"/>
    <g transform="translate(528 52) scale(4.6)" shape-rendering="crispEdges">${CAMARON}</g>${t(256, 30, 'Lumennk English')}${t(318, 24, 'Constancia de aprovechamiento', 'Atkinson Hyperlegible', 400, '#5A5486')}${t(398, E.p.nombre.length > 16 ? 50 : 64, E.p.nombre, 'Poppins', 700)}${t(462, 26, 'aprobó el examen interno de nivel', 'Atkinson Hyperlegible', 400)}${t(572, 100, n, 'Poppins', 700, '#6A35E8')}${t(616, 28, N.nombre)}${t(686, 24, `Nota: ${r.ac} %. Fecha: ${bonita(r.f)}`, 'Atkinson Hyperlegible', 400)}${t(792, 18, 'Documento personal de estudio. No equivale a una certificación oficial del MCER.', 'Atkinson Hyperlegible', 400, '#5A5486')}</svg>`;
  const v = await dialogo({ titulo: `Constancia de nivel ${n}`, clase: 'const', cuerpo: html`<div class="const-v">${crudo(svg.replace(/<style>.*?<\/style>/s, '').replace('width="1200" height="850"', 'role="img" aria-label="Constancia"'))}</div>`, botones: [['', 'Cerrar', 'btn suave'], ['png', 'Descargar imagen', 'btn']] });
  if (v !== 'png') return;
  try {
    const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await img.decode();
    const c = document.createElement('canvas'); c.width = 2400; c.height = 1700; c.getContext('2d').drawImage(img, 0, 0, 2400, 1700);
    const b = await new Promise((ok) => c.toBlob(ok, 'image/png')); if (!b) throw new Error('png'); descarga(`constancia-${n}.png`, b);
  } catch { descarga(`constancia-${n}.svg`, svg, 'image/svg+xml'); }
  aviso('Constancia descargada.', 'download');
}

/* Importar una copia */
async function importa(f) {
  let p;
  try { if (f.size > 8e6) throw new Error('tamaño'); const o = JSON.parse(await f.text()); if (o.app !== APP.clave || !o.perfil) throw new Error('formato'); p = sanea(o.perfil); } catch { aviso('Ese archivo no es una copia válida de Lumennk English.', 'circle-alert'); return; }
  const ex = E.raiz.perfiles[p.id];
  if (ex && !await confirma('Este perfil ya existe', `La copia de ${p.nombre} (${p.xp.toLocaleString('es')} XP) reemplazará al perfil actual (${ex.xp.toLocaleString('es')} XP).`, 'Reemplazar')) return;
  E.raiz.perfiles[p.id] = p; activa(p.id); document.body.classList.remove('sin-marco'); ve('aprender'); aviso(`Copia restaurada. Hola de nuevo, ${p.nombre}.`, 'check');
}

/* ----- Navegación ----- */
const ve = (h) => { if (location.hash.slice(1) === h) pintaVista(true); else location.hash = h; };
function pintaVista(foco) {
  if (!E.p) return bienvenida();
  document.body.classList.remove('sin-marco');
  const h = location.hash.slice(1) || 'aprender', [r, ...x] = h.split('-'), arg = x.join('-');
  const nombre = r === 'unidad' ? 'unidad' : r === 'perfil' && PERFIL[arg || 'progreso'] ? 'perfil' : VISTAS[h] ? h : 'aprender';
  V.sec = ['verbos', 'falsos', 'sonidos', 'corrector'].includes(nombre) ? 'practicar' : nombre === 'unidad' ? 'aprender' : nombre;
  alDia(); marco();
  const c = nombre === 'unidad' ? VISTAS.unidad(arg) : nombre === 'perfil' ? VISTAS.perfil(arg || 'progreso') : VISTAS[nombre]();
  if (!c) return;
  const v = $('#vista'); pinta(v, c); v.dataset.v = nombre;
  document.title = `${$('h1', v)?.textContent || ''} | ${APP.nombre}`;
  if (foco) { scrollTo(0, 0); $('h1', v)?.focus({ preventScroll: true }); }
  LumennkAds.pinta();
}
let volviendo = false;
addEventListener('hashchange', async () => {
  if (location.hash === '#leccion') { if (!S && !volviendo) ve('aprender'); volviendo = false; return; }
  if (S) { // Botón «atrás» del navegador en plena actividad
    if ($('dialog[open]')) return;
    const destino = location.hash.slice(1);
    if (S.i > 0) { volviendo = true; location.hash = 'leccion'; if (!await pideSalir()) return; return; }
    cierraSesion(); return ve(destino);
  }
  if (!$('#sesion').hidden) cierraSesion();
  $$('dialog[open]').forEach((d) => d.close(''));
  pintaVista(true);
});

document.addEventListener('click', (e) => {
  const v = e.target.closest('[data-di]');
  if (v) { di(v.dataset.di, { lento: !!v.dataset.lento, el: v.classList.contains('cam-voz') ? v : v.closest('.oido')?.querySelector('.cam-voz') || v }); return; }
  const w = e.target.closest('[data-pal]');
  if (w) { const d = busca(w.dataset.pal); if (d) fichaPalabra(d.en, w.dataset.pal); else di(w.dataset.pal), aviso(`«${w.dataset.pal}» no está en el diccionario. Escucha cómo suena.`); return; }
  const b = e.target.closest('[data-a]');
  if (b && !b.disabled) { e.preventDefault(); ACC[b.dataset.a]?.(b); }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'q') { V.dic.q = e.target.value; V.dic.n = 60; pinta($('#dic-l'), listaDic()); }
  if (e.target.id === 'libre') { E.p.textos.libre = e.target.value.slice(0, 6000); clearTimeout(V.t); V.t = setTimeout(guarda, 400); }
});
document.addEventListener('change', (e) => {
  const x = e.target;
  if (x.id === 'archivo' && x.files[0]) { importa(x.files[0]); x.value = ''; return; }
  if (x.id === 'nombre') { const n = x.value.trim(); if (n) { E.p.nombre = n; guarda(); $('.p-cab h1').textContent = n; aviso('Nombre guardado.', 'check'); } else x.value = E.p.nombre; return; }
  const k = x.dataset?.cfg; if (!k) return;
  const v = x.type === 'checkbox' ? x.checked : k === 'ritmo' || k === 'meta' ? +x.value : x.value;
  if (k === 'meta') E.p.meta = v; else E.p.cfg[k] = v;
  guarda(); aplicaCfg();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches?.('tr[data-di]')) { e.target.click(); return; }
  if (!document.body.classList.contains('en-sesion') || $('dialog[open]')) return;
  if (e.key === 'Escape') { if (S) pideSalir(); return; }
  const campo = e.target.matches?.('input, textarea');
  if (e.key === 'Enter' && !e.shiftKey && (e.target.id === 'resp' || !campo && !e.target.closest?.('button, a, summary') || e.target.matches?.('.op[aria-checked=true]'))) { const b = $('#sigue'); if (b && !b.disabled) { e.preventDefault(); b.click(); } return; }
  if (!campo && /^[1-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) $$('.op:not(.par)', $('#sesion'))[e.key - 1]?.click();
});
/* Otra pestaña guardó cambios: se usa la versión más reciente en lugar de sobrescribirla */
addEventListener('storage', (e) => { if (e.key === APP.clave && !S) { carga(); aplicaCfg(); if ($('#sesion').hidden) pintaVista(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) calla(); else if (E.p && !S && $('#sesion').hidden && !document.body.classList.contains('sin-marco') && E.p.mis.dia !== fecha()) pintaVista(); });
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aplicaCfg);
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', aplicaCfg);

leeContenido(); carga(); aplicaCfg();
if (location.hash === '#leccion') history.replaceState(null, '', location.pathname + location.search);
if (E.memoria) aviso('Este navegador bloquea el almacenamiento: tu progreso se perderá al cerrar. Exporta una copia antes de salir.', 'circle-alert');
if (E.p) { alDia(); guarda(); }
pintaVista();
