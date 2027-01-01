/* ---------- Pantallas ---------- */
const MENU = [['aprender', 'Aprender', 'book-open'], ['practicar', 'Practicar', 'dumbbell'], ['diccionario', 'Diccionario', 'languages'], ['examenes', 'Exámenes', 'clipboard-check'], ['perfil', 'Perfil', 'user']];
const cab = (t, sub = '', der = '') => html`<header class="v-cab"><div><h1 tabindex="-1">${t}</h1>${sub ? html`<p>${sub}</p>` : ''}</div>${der}</header>`;
const barraMini = (v, m, et) => html`<span class="mini" role="img" aria-label="${et || `${v} de ${m}`}"><i style="width:${lim(pct(v, m), 0, 100)}%"></i></span>`;

function marco() {
  const p = E.p;
  pinta($('#marcador'), html`<a href="#aprender" class="logo-a" aria-label="Lumennk English, inicio">${logo()}</a><div class="fichas-e">
    <a href="#perfil" class="dato racha ${p.racha.ult === fecha() ? 'on' : ''}" aria-label="Racha de ${plural(p.racha.n, 'día')}">${ico('flame')}<b>${p.racha.n}</b></a>
    <a href="#perfil-tienda" class="dato" aria-label="${plural(p.perlas, 'perla')}">${perla()}<b>${p.perlas.toLocaleString('es')}</b></a>
    <a href="#perfil" class="dato" aria-label="Nivel de usuario ${nivelDe(p.xp)}, ${p.xp} XP">${ico('zap')}<b>Nv ${nivelDe(p.xp)}</b></a></div>`);
  pinta($('#menu'), html`<div class="menu-in">${MENU.map(([h, t, i]) => html`<a href="#${h}" ${crudo(h === V.sec ? 'aria-current="page"' : '')}>${ico(i)}<span>${t}</span></a>`)}</div>`);
}
const V = { sec: 'aprender', dic: { q: '', f: 'todo', n: 60 } };

/* ----- Aprender ----- */
function estante(u) {
  const ab = unidadAbierta(u), n = avanceUnidad(u), ap = hecha(u, 'ex'), sig = siguiente(u.nivel), act = ab && sig?.u === u ? sig.p.k : '';
  return html`<section class="unidad ${ab ? '' : 'cerrada'} ${ap ? 'lista' : ''}" id="u-${u.id}" aria-labelledby="t-${u.id}">
    <div class="unidad-t"><span class="unidad-i">${ico(u.icono)}</span><div><h3 id="t-${u.id}">${u.n}. ${u.titulo}</h3><p>${u.meta}</p></div>${ab ? html`<a class="icono" href="#unidad-${u.id}" aria-label="Guía de la unidad ${u.titulo}">${ico('list-checks')}</a>` : html`<span class="icono" aria-hidden="true">${ico('lock')}</span>`}</div>
    <div class="estante"><div class="libros">${PARTES.map((p, i) => {
      const h = hecha(u, p.k), pa = parteAbierta(u, p.k), [c, t] = LIBROS[(i + u.n) % LIBROS.length], es = h ? 'hecho' : p.k === act ? 'actual' : pa ? 'abierto' : 'candado';
      return html`<button type="button" class="libro ${es} ${p.k === 'ex' ? 'examen' : ''}" style="--c:${c};--tx:${t};--h:${[0, 12, 4, 16, 8, 0, 14, 6, 18][(i + u.n * 2) % 9]}px" data-a="leccion" data-u="${u.id}" data-k="${p.k}" aria-label="${p.largo}: ${{ hecho: 'completada', actual: 'siguiente lección', abierto: 'disponible', candado: 'bloqueada' }[es]}">
        ${es === 'actual' ? html`<span class="libro-cam">${camaron('')}</span>` : ''}<span class="libro-t">${p.nombre}</span><span class="libro-i">${ico(h ? 'check' : pa ? p.icono : 'lock')}</span></button>`;
    })}</div></div>${ab && !ap && n ? html`<p class="unidad-n">${n} de ${PARTES.length} lecciones</p>` : ''}</section>`;
}
const tarjetaMisiones = () => {
  const p = E.p, ms = p.mis.ids.map((i) => MISIONES.find((m) => m.id === i)), todas = ms.every((m) => valMision(m) >= m.n);
  return html`<section class="lado"><h2>Misiones de hoy</h2><ul class="misiones">${ms.map((m) => { const v = Math.min(valMision(m), m.n), si = v >= m.n, co = p.mis.cobradas.includes(m.id);
    return html`<li class="${co ? 'cobrada' : ''}"><span class="mi">${ico(co ? 'check' : m.ic)}</span><div><p>${m.t(m.n)}</p>${barraMini(v, m.n)}</div>${si && !co ? html`<button type="button" class="btn chico" data-a="cobra" data-m="${m.id}">Cobrar 10</button>` : html`<small>${v}/${m.n}</small>`}</li>`; })}</ul>
    ${p.mis.cofre ? html`<p class="ayuda">Recompensas de hoy cobradas. Mañana hay misiones nuevas.</p>` : html`<button type="button" class="btn ${todas ? '' : 'suave'} ancho" data-a="cofre" ${todas ? '' : 'disabled'}>${ico('gift')} ${todas ? 'Abrir el cofre del día' : 'Cofre: completa las tres'}</button>`}</section>`;
};
const semana = () => { const h = hoyN(), l = (new Date().getDay() + 6) % 7; return html`<div class="semana">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d, i) => { const n = h - l + i, si = (dia(deDia(n)).xp || 0) > 0; return html`<span class="${si ? 'si' : ''} ${i === l ? 'hoy' : ''}"><i>${si ? ico('check') : ''}</i>${d}</span>`; })}</div>`; };

const VISTAS = {
  aprender() {
    const p = E.p, n = NIVELES.find((x) => x.id === p.ver), sig = nivelAbierto(n.id) ? siguiente(n.id) : null, hoy = dia().xp || 0, av = avanceNivel(n.id), pen = pendientes().length;
    return html`<div class="dos"><div class="princ">
      <div class="saludo"><h1 tabindex="-1">Hola, ${p.nombre}</h1><div class="meta-hoy"><span>${hoy >= p.meta ? 'Meta de hoy cumplida' : `Meta de hoy: ${hoy} de ${p.meta} XP`}</span>${barraMini(hoy, p.meta, `${hoy} de ${p.meta} XP`)}</div></div>
      ${sig ? html`<button type="button" class="continuar" data-a="leccion" data-u="${sig.u.id}" data-k="${sig.p.k}"><span class="cont-i">${ico('play')}</span><span><small>${avanceUnidad(sig.u) || sig.u.n > 1 ? 'Continuar' : 'Empezar'}: ${sig.p.largo.toLowerCase()}</small><b>${sig.u.titulo}</b></span></button>` : ''}
      ${pen >= 5 ? html`<a class="tira" href="#practicar">${ico('refresh-cw')}<span>Tienes ${plural(pen, 'palabra')} para repasar hoy</span>${ico('chevron-right')}</a>` : ''}
      <div class="niveles" role="group" aria-label="Nivel">${NIVELES.map((x) => html`<button type="button" data-a="nivel" data-n="${x.id}" aria-pressed="${x.id === n.id}">${nivelAbierto(x.id) ? '' : ico('lock')}<b>${x.id}</b><small>${avanceNivel(x.id)} %</small></button>`)}</div>
      <div class="nivel-t"><div><h2>${n.id}: ${n.nombre}</h2><p>${n.meta}</p></div></div>
      ${nivelAbierto(n.id) ? '' : html`<div class="cerrado">${ico('lock')}<div><b>Este nivel todavía está cerrado</b><p>Se abre al completar el anterior, o si apruebas su examen de nivel o la prueba de ubicación.</p></div><a class="btn suave" href="#examenes">Ver exámenes</a></div>`}
      ${deNivel(n.id).map(estante)}
      ${nivelAbierto(n.id) ? html`<a class="tira" href="#examenes">${ico('graduation-cap')}<span>${av === 100 ? `Completaste ${n.id}. Haz el examen del nivel` : `¿Ya dominas ${n.id}? Haz el examen del nivel`}</span>${ico('chevron-right')}</a>` : ''}
      <div class="anuncio" data-espacio="inicio" hidden></div>
    </div><aside class="lateral">${tarjetaMisiones()}<section class="lado"><h2>Tu semana</h2>${semana()}<p class="ayuda">${p.racha.n ? `Racha de ${plural(p.racha.n, 'día')}. ` : 'Completa una actividad para empezar tu racha. '}${p.racha.escudos ? `Tienes ${plural(p.racha.escudos, 'escudo')}.` : ''}</p></section></aside></div>`;
  },
  unidad(id) {
    const u = unidad(id); if (!u || !unidadAbierta(u)) return ve('aprender');
    return html`<a class="volver" href="#aprender">${ico('arrow-left')} Volver a ${u.nivel}</a>${cab(u.titulo, u.meta)}
      <div class="guia-u"><section><h2>${u.g.titulo}</h2><article class="guia">${guiaHTML(u.g)}</article><button type="button" class="btn" data-a="repasa-gram" data-u="${u.id}">Practicar esta gramática</button></section>
      <section><h2>Vocabulario</h2><ul class="lista-v">${u.v.map((w) => html`<li>${altavoz(w.en, `Escuchar ${w.en}`)}<button type="button" class="lv" data-a="palabra" data-p="${w.en}"><b lang="en">${w.en}</b><span>${w.es}</span></button></li>`)}</ul>
      <h2>Frases clave</h2>${u.s.map((s) => html`<div class="ejemplo">${altavoz(s.en, 'Escuchar la frase')}<div><b lang="en">${s.en}</b><span>${s.es}</span></div></div>`)}</section></div>`;
  },

  practicar() {
    const pen = pendientes().length, pal = Object.keys(E.p.pal).length, err = E.p.err.length;
    const T = (a, i, t, d, n = '', off = false, c = 0) => html`<button type="button" class="prac" data-a="${a}" style="--c:${LIBROS[c][0]};--tx:${LIBROS[c][1]}" ${off ? 'disabled' : ''}><span class="prac-i">${ico(i)}</span><span><b>${t}</b><small>${d}</small></span>${n ? html`<em>${n}</em>` : ''}</button>`;
    return html`${cab('Practicar', 'Repasa lo aprendido y entrena una habilidad concreta.')}
      <section class="destacado"><div class="dest-c">${camaron('')}</div><div><h2>Repaso inteligente</h2><p>${!pal ? 'Completa tu primera lección de palabras y aquí aparecerán para repasarlas.' : pen ? `Hay ${plural(pen, 'palabra')} a punto de olvidarse. Repásalas justo a tiempo.` : 'Estás al día. Puedes adelantar un repaso si quieres.'}</p><button type="button" class="btn" data-a="repaso" ${pal ? '' : 'disabled'}>${pen ? 'Repasar ahora' : 'Adelantar repaso'}</button></div></section>
      <h2 class="sub">Habilidades</h2><div class="pracs">
      ${T('errores', 'list-checks', 'Cuaderno de errores', err ? 'Corrige lo que has fallado' : 'Vacío: aquí llegará lo que falles', err || '', !err, 5)}
      ${T('p-escucha', 'headphones', 'Dictado', 'Escucha y escribe frases de tu nivel', '', !hayTTS(), 1)}
      ${T('p-habla', 'mic', 'Repite en voz alta', 'Lee frases y compara tu pronunciación', '', false, 2)}
      ${T('p-banco', 'puzzle', 'Construye frases', 'Ordena y traduce oraciones', '', false, 3)}
      ${T('p-gram', 'spell-check', 'Mezcla de gramática', 'Preguntas de las unidades que ya abriste', '', false, 0)}
      ${T('contrarreloj', 'timer', 'Contrarreloj', 'Un minuto, todas las palabras que puedas', E.p.cont.record ? `Récord ${E.p.cont.record}` : '', false, 4)}</div>
      <h2 class="sub">Recursos</h2><div class="pracs">
      ${T('ir-verbos', 'history', 'Verbos irregulares', `Tabla y práctica de ${EXTRA.verbos.length} verbos`, '', false, 1)}
      ${T('ir-falsos', 'eye', 'Falsos amigos', 'Palabras que engañan a quien habla español', '', false, 2)}
      ${T('ir-sonidos', 'volume-2', 'Sonidos del inglés', 'Guía de pronunciación y pares parecidos', '', false, 3)}
      ${T('ir-corrector', 'pencil', 'Revisor de textos', 'Escribe libremente y detecta errores típicos', '', false, 5)}</div>`;
  },
  verbos() {
    return html`<a class="volver" href="#practicar">${ico('arrow-left')} Volver a Practicar</a>${cab('Verbos irregulares', 'Toca una fila para escuchar las tres formas.', html`<button type="button" class="btn" data-a="p-verbos">Practicar</button>`)}
      <div class="tabla larga"><table><thead><tr><th scope="col">Base</th><th scope="col">Pasado</th><th scope="col">Participio</th><th scope="col">Significado</th></tr></thead><tbody>${EXTRA.verbos.map(([a, b, c, d]) => html`<tr data-di="${a}, ${b.replace(' / ', ', ')}, ${c}" tabindex="0"><th scope="row" lang="en">${a}</th><td lang="en">${b}</td><td lang="en">${c}</td><td>${d}</td></tr>`)}</tbody></table></div>`;
  },
  falsos() {
    return html`<a class="volver" href="#practicar">${ico('arrow-left')} Volver a Practicar</a>${cab('Falsos amigos', 'Se parecen a una palabra en español, pero significan otra cosa.', html`<button type="button" class="btn" data-a="p-falsos">Practicar</button>`)}
      <div class="falsos">${EXTRA.falsos.map(([en, es, no, bien, ej]) => html`<article class="falso"><h2 lang="en">${en} ${altavoz(en, `Escuchar ${en}`)}</h2><p class="bien">${ico('check')}<span>${mayus(es)}</span></p><p class="mal">${ico('x')}<span>${mayus(no)} se dice <b lang="en">${bien.replaceAll('; ', ' / ')}</b></span></p><p class="por" lang="en">${ej.replaceAll('*', '')}</p></article>`)}</div>`;
  },
  sonidos() {
    return html`<a class="volver" href="#practicar">${ico('arrow-left')} Volver a Practicar</a>${cab('Sonidos del inglés', 'Los que más cuestan cuando tu lengua es el español.')}
      <div class="sonidos">${EXTRA.sonidos.map(([s, ej, d]) => html`<article class="sonido"><span class="fon">${s}</span><div><p>${d}</p><p class="son-ej">${ej.split(', ').map((w) => html`<button type="button" class="enlace" data-di="${w}" lang="en">${ico('volume-2')}${w}</button>`)}</p></div></article>`)}</div>
      <h2 class="sub">Pares parecidos</h2><p class="ayuda">Un solo sonido cambia el significado. Escúchalos y después ponte a prueba.</p><button type="button" class="btn" data-a="p-pares" ${hayTTS() ? '' : 'disabled'}>Distinguir de oído</button>
      <div class="pares">${EXTRA.pares.map(([a, b, ea, eb, n]) => html`<div class="par-c"><button type="button" data-di="${a}"><b lang="en">${a}</b><small>${ea}</small></button><button type="button" data-di="${b}"><b lang="en">${b}</b><small>${eb}</small></button><p>${n}</p></div>`)}</div>`;
  },
  corrector() {
    return html`<a class="volver" href="#practicar">${ico('arrow-left')} Volver a Practicar</a>${cab('Revisor de textos', 'Detecta calcos y errores típicos del español con reglas fijas, sin conexión.')}
      <textarea class="campo" id="libre" rows="9" lang="en" aria-label="Tu texto en inglés" placeholder="Escribe o pega aquí tu texto en inglés">${E.p.textos.libre || ''}</textarea><div class="fila"><button type="button" class="btn" data-a="revisa-libre">Revisar</button><button type="button" class="btn suave" data-a="oye-libre">${ico('volume-2')} Escuchar mi texto</button></div><div id="rev-libre"></div>`;
  },

  diccionario() {
    const d = V.dic;
    return html`${cab('Diccionario', `${DIC.size.toLocaleString('es')} palabras y expresiones, en inglés o en español.`)}
      <div class="busca">${ico('search')}<input id="q" class="campo" type="search" value="${d.q}" placeholder="Busca en inglés o español" aria-label="Buscar en el diccionario" autocomplete="off" autocapitalize="off" spellcheck="false"></div>
      <div class="filtros" role="group" aria-label="Filtrar">${[['todo', 'Todas'], ['fav', 'Guardadas'], ['mias', 'Practicadas'], ...NIVELES.map((n) => [n.id, n.id])].map(([f, t]) => html`<button type="button" data-a="filtro" data-f="${f}" aria-pressed="${d.f === f}">${t}</button>`)}</div><div id="dic-l">${listaDic()}</div>`;
  },

  examenes() {
    const p = E.p;
    return html`${cab('Exámenes', 'Comprueba tu nivel cuando quieras. Las respuestas se revisan al final.')}
      <section class="destacado"><div class="dest-c">${camaron('')}</div><div><h2>Prueba de ubicación</h2><p>Hasta 25 preguntas que se detienen al llegar a tu nivel. Unos 5 minutos. ${p.exam.ubica ? `Último resultado: ${NIVELES[p.exam.ubica.niv]?.id || 'A1'}.` : ''}</p><button type="button" class="btn" data-a="ubica">${p.exam.ubica ? 'Repetir la prueba' : 'Empezar la prueba'}</button></div></section>
      <h2 class="sub">Exámenes de nivel</h2><p class="ayuda">Gramática, vocabulario, escucha, lectura y conversación. Se aprueba con 80 % y abre el nivel siguiente.</p>
      <ul class="examenes">${NIVELES.map((n) => { const r = p.exam[n.id], ab = nivelAbierto(n.id); return html`<li class="${r?.ok ? 'ok' : ''}"><span class="ex-n">${n.id}</span><div><b>${n.nombre}</b><small>${r ? `Mejor nota: ${r.ac} %` : ab ? 'Sin presentar' : 'Se abre con el nivel'}</small></div>${r?.ok ? html`<button type="button" class="btn suave chico" data-a="constancia" data-n="${n.id}">Constancia</button>` : ''}<button type="button" class="btn ${r?.ok ? 'suave' : ''} chico" data-a="ex-nivel" data-n="${n.id}" ${ab ? '' : 'disabled'}>${r ? 'Repetir' : 'Presentar'}</button></li>`; })}</ul>
      <h2 class="sub">Examen general</h2><section class="general"><div><b>50 preguntas de A1 a C1</b><p>Mide cuánto dominas de cada nivel. No abre ni cierra nada: sirve para ver tu avance.${p.exam.general ? ` Mejor nota: ${p.exam.general.ac} %.` : ''}</p></div><button type="button" class="btn" data-a="general">Presentar examen general</button></section>`;
  },

  perfil(tab = 'progreso') {
    const p = E.p, n = nivelDe(p.xp), a = xpNivel(n), b = xpNivel(n + 1);
    const T = [['progreso', 'Progreso', 'perfil'], ['logros', 'Logros', 'perfil-logros'], ['tienda', 'Tienda', 'perfil-tienda'], ['ajustes', 'Ajustes', 'perfil-ajustes']];
    return html`<header class="p-cab"><span class="p-cam">${camaron('')}</span><div><h1 tabindex="-1">${p.nombre}</h1><p>${tituloDe(n)}, nivel ${n}</p><div class="p-xp">${barraMini(p.xp - a, b - a, `${p.xp - a} de ${b - a} XP para subir de nivel`)}<small>${(b - p.xp).toLocaleString('es')} XP para el nivel ${n + 1}</small></div></div><button type="button" class="btn suave chico" data-a="perfiles">${ico('users')} Perfiles</button></header>
      <nav class="tabs" aria-label="Secciones del perfil">${T.map(([k, t, h]) => html`<a href="#${h}" ${crudo(k === tab ? 'aria-current="page"' : '')}>${t}</a>`)}</nav>${PERFIL[tab]()}`;
  },
};

const PERFIL = {
  progreso() {
    const p = E.p, h = hoyN(), ds = Array.from({ length: 14 }, (_, i) => { const f = deDia(h - 13 + i); return { f, v: dia(f).xp || 0 }; }), mx = Math.max(p.meta, ...ds.map((d) => d.v)), seg = Object.values(p.dias).reduce((a, d) => a + (d.seg || 0), 0);
    const HAB = [['vocabulario', 'Vocabulario'], ['gramatica', 'Gramática'], ['escucha', 'Escucha'], ['habla', 'Habla'], ['lectura', 'Lectura'], ['escritura', 'Escritura'], ['conversacion', 'Conversación']];
    const pal = Object.values(p.pal), dom = pal.filter((w) => w.c >= 4).length, ej = p.cont.ej || 0;
    const nom = (f) => new Date(f + 'T12:00').toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
    return html`<dl class="cifras"><div><dt>XP total</dt><dd>${p.xp.toLocaleString('es')}</dd></div><div><dt>Mejor racha</dt><dd>${plural(p.racha.mejor, 'día')}</dd></div><div><dt>Lecciones</dt><dd>${Object.keys(p.lec).length}</dd></div><div><dt>Palabras dominadas</dt><dd>${dom} <small>de ${pal.length} practicadas</small></dd></div><div><dt>Tiempo de estudio</dt><dd>${minutos(seg)}</dd></div><div><dt>Aciertos</dt><dd>${ej ? pct(p.cont.ok || 0, ej) + ' %' : 'Sin datos'}</dd></div></dl>
      <div class="dos-c"><section class="lado"><h2>XP de los últimos 14 días</h2><div class="grafica" role="img" aria-label="XP por día. ${ds.map((d) => `${nom(d.f)}: ${d.v}`).join('; ')}"><span class="linea-meta" style="bottom:calc(${(p.meta / mx) * 100}% * .78 + 22px)"></span>${ds.map((d, i) => html`<div class="col" title="${nom(d.f)}: ${d.v} XP"><span>${d.v || ''}</span><i class="${d.v >= p.meta ? 'meta' : ''}" style="height:${(d.v / mx) * 78}%"></i><small>${i % 2 ? '' : +d.f.slice(8)}</small></div>`)}</div><p class="ayuda">La línea marca tu meta diaria: ${p.meta} XP.</p></section>
      <section class="lado"><h2>Aciertos por habilidad</h2><ul class="habs">${HAB.map(([k, t]) => { const x = p.hab[k]; return html`<li><span>${t}</span>${x?.t ? barraMini(x.ok, x.t, `${t}: ${pct(x.ok, x.t)} %`) : html`<span class="mini"></span>`}<b>${x?.t ? pct(x.ok, x.t) + ' %' : 'Sin datos'}</b></li>`; })}</ul></section>
      <section class="lado"><h2>Avance por nivel</h2><ul class="habs">${NIVELES.map((n) => html`<li><span>${n.id} ${n.nombre}</span>${barraMini(avanceNivel(n.id), 100, `${n.id}: ${avanceNivel(n.id)} %`)}<b>${avanceNivel(n.id)} %</b></li>`)}</ul></section>
      <section class="lado"><h2>Historial</h2>${p.hist.length ? html`<ul class="hist">${p.hist.slice(0, V.hist || 8).map((x) => html`<li>${ico(x.ic)}<div><p>${x.t}</p><small>${bonita(x.f)}${x.ac != null ? `, ${x.ac} % de aciertos` : ''}</small></div><b>+${x.xp} XP</b></li>`)}</ul>${p.hist.length > (V.hist || 8) ? html`<button type="button" class="btn suave ancho" data-a="mas-hist">Ver más</button>` : ''}` : html`<p class="ayuda">Aquí verás cada actividad que completes.</p>`}</section></div>`;
  },
  logros() {
    const g = LOGROS.filter((l) => E.p.logros[l.id]).length;
    return html`<p class="ayuda">${g} de ${LOGROS.length} conseguidos. Cada logro entrega ${PREMIO_LOGRO} perlas.</p><ul class="logros">${LOGROS.map((l) => { const si = E.p.logros[l.id], v = Math.min(l.v(), l.n); return html`<li class="${si ? 'si' : ''}">${insignia(l.ic, ...l.c, !!si)}<div><b>${l.t}</b><p>${l.d}</p>${si ? html`<small>Conseguido el ${bonita(si)}</small>` : html`${barraMini(v, l.n)}<small>${v.toLocaleString('es')} de ${l.n.toLocaleString('es')}</small>`}</div></li>`; })}</ul>`;
  },
  tienda() {
    const p = E.p;
    return html`<p class="ayuda">Tienes ${plural(p.perlas, 'perla')}. Se ganan estudiando; no se compran con dinero.</p>
      <section class="escudo">${ico('shield')}<div><h2>Escudo de racha</h2><p>Protege tu racha si un día no estudias. Se usa solo. Tienes ${p.racha.escudos} de 2.</p></div><button type="button" class="btn" data-a="escudo" ${p.racha.escudos >= 2 || p.perlas < 60 ? 'disabled' : ''}>${perla()} 60</button></section>
      <h2 class="sub">Colores del camarón</h2><ul class="pieles">${VARIANTES.map((v) => { const t = p.comprado.includes(v.id), u = p.avatar === v.id; return html`<li>${camaron('', v.id)}<b>${v.nombre}</b><button type="button" class="btn ${u ? 'suave' : t ? 'suave' : ''} chico" data-a="piel" data-v="${v.id}" ${u || (!t && p.perlas < v.precio) ? 'disabled' : ''}>${u ? 'En uso' : t ? 'Usar' : html`${perla()} ${v.precio}`}</button></li>`; })}</ul>`;
  },
  ajustes() {
    const p = E.p, c = p.cfg;
    const sel = (k, t, ops, d = '') => html`<label class="aj"><span><b>${t}</b>${d ? html`<small>${d}</small>` : ''}</span><select data-cfg="${k}">${ops.map(([v, x]) => html`<option value="${v}" ${crudo(String(k === 'meta' ? p.meta : c[k]) === String(v) ? 'selected' : '')}>${x}</option>`)}</select></label>`;
    const int = (k, t, d) => html`<label class="aj"><span><b>${t}</b><small>${d}</small></span><input type="checkbox" class="inter" role="switch" data-cfg="${k}" ${crudo(c[k] ? 'checked' : '')}></label>`;
    return html`<div class="ajustes"><section><h2>Estudio</h2>
      <label class="aj"><span><b>Nombre</b></span><input class="campo" id="nombre" maxlength="24" value="${p.nombre}" autocomplete="off"></label>
      ${sel('meta', 'Meta diaria', METAS.map((m) => [m[0], `${m[0]} XP (${m[1].toLowerCase()})`]))}
      ${int('libre', 'Modo libre', 'Abre todas las lecciones y niveles sin seguir el orden.')}</section>
      <section><h2>Audio</h2>${sel('acento', 'Acento', [['en-US', 'Estados Unidos'], ['en-GB', 'Reino Unido']], 'Según las voces instaladas en tu dispositivo.')}${sel('ritmo', 'Velocidad de la voz', [[0.75, 'Lenta'], [0.9, 'Pausada'], [1, 'Normal'], [1.15, 'Rápida']])}
      <div class="aj"><span><b>Probar la voz</b></span><button type="button" class="btn suave chico" data-di="Hello! This is how I sound.">${ico('volume-2')} Escuchar</button></div>
      ${sel('voz', 'Ejercicios de habla', [['auto', 'Reconocer mi voz'], ['propia', 'Evaluarme yo']], Rec ? 'El reconocimiento es del navegador y puede necesitar conexión.' : 'Tu navegador no reconoce la voz: te evaluarás tú.')}
      ${int('sonido', 'Efectos de sonido', 'Notas de trompeta al acertar, fallar o terminar.')}</section>
      <section><h2>Aspecto</h2>${sel('tema', 'Tema', [['auto', 'Igual que el dispositivo'], ['claro', 'Claro'], ['oscuro', 'Oscuro']])}${int('animar', 'Animaciones', 'Desactívalas si prefieres menos movimiento.')}</section>
      <section><h2>Copia de seguridad</h2><p class="ayuda">Tu progreso vive solo en este navegador. Si borras sus datos o cambias de dispositivo, necesitarás una copia.</p><div class="fila"><button type="button" class="btn suave" data-a="exporta">${ico('download')} Exportar</button><button type="button" class="btn suave" data-a="importa">${ico('upload')} Importar</button></div><input type="file" id="archivo" accept=".json,application/json" hidden></section>
      <section><h2>Zona delicada</h2><div class="fila"><button type="button" class="btn suave" data-a="reinicia">${ico('refresh-cw')} Reiniciar progreso</button><button type="button" class="btn peligro" data-a="borra">${ico('trash-2')} Eliminar perfil</button></div></section>
      <section><h2>Acerca de</h2><p class="ayuda">${APP.nombre} ${APP.version}. Contenido escrito de antemano y corrección por reglas: la aplicación no usa inteligencia artificial, no pide cuenta y no envía tus datos a ningún servidor.</p><p class="ayuda">Tipografías Poppins y Atkinson Hyperlegible (SIL Open Font License 1.1). Iconos de Lucide (ISC).</p></section></div>`;
  },
};
const METAS = [[15, 'Tranquila', 'Unos 5 minutos al día'], [30, 'Regular', 'Unos 10 minutos al día'], [50, 'Intensa', 'Unos 20 minutos al día'], [80, 'A fondo', 'Más de 30 minutos al día']];

/* ----- Diccionario ----- */
const ORDEN = () => ORDEN.l ??= [...DIC.values()].sort((a, b) => a.en.localeCompare(b.en, 'en', { sensitivity: 'base' }));
function resultadosDic() {
  const d = V.dic, q = sinTilde(d.q.trim());
  let l = ORDEN().filter((x) => d.f === 'todo' || (d.f === 'fav' ? E.p.favs[x.en.toLowerCase()] : d.f === 'mias' ? E.p.pal[x.en.toLowerCase()] : x.nivel === d.f));
  if (q) {
    const pun = (x) => { const e = sinTilde(x.en), s = sinTilde(x.es), ps = s.split(/[;()\s]+/); return e === q ? 0 : s.split('; ').includes(q) ? 1 : e.startsWith(q) ? 2 : ps.includes(q) ? 3 : ps.some((w) => w.startsWith(q)) ? 4 : q.length > 2 && (e.includes(q) || s.includes(q)) ? 5 : 9; };
    l = l.map((x) => [pun(x), x]).filter(([n]) => n < 9).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
    if (!l.length && d.f === 'todo') { const x = busca(q); if (x) l = [x]; }
  }
  return l;
}
function listaDic() {
  const l = resultadosDic(), d = V.dic;
  if (!l.length) return html`<p class="vacio">${d.q ? `No encontramos «${d.q}». Prueba con la forma básica de la palabra.` : d.f === 'fav' ? 'Guarda palabras con la estrella y las verás aquí.' : 'Practica alguna lección y tus palabras aparecerán aquí.'}</p>`;
  return html`<ul class="lista-v dic">${l.slice(0, d.n).map((w) => html`<li>${altavoz(w.en, `Escuchar ${w.en}`)}<button type="button" class="lv" data-a="palabra" data-p="${w.en}"><b lang="en">${w.en}</b><span>${w.es}</span></button>${w.nivel ? html`<em>${w.nivel}</em>` : ''}</li>`)}</ul>${l.length > d.n ? html`<button type="button" class="btn suave ancho" data-a="mas-dic">Mostrar más (${(l.length - d.n).toLocaleString('es')})</button>` : ''}`;
}
function fichaPalabra(en, forma = '') {
  const w = DIC.get(en.toLowerCase()); if (!w) return;
  const k = w.en.toLowerCase(), v = EXTRA.verbos.find((x) => x[0] === k), f = EXTRA.falsos.find((x) => x[0] === k), p = E.p.pal[k];
  dialogo({ titulo: w.en, clase: 'ficha-p', botones: [], cuerpo: html`<div class="fp-cab">${altavoz(w.en)}<div><p class="fp-es">${w.es}</p><small>${CLASES[w.cl] || ''}${w.nivel ? `, nivel ${w.nivel}` : ''}${forma && forma.toLowerCase() !== k ? `. En el texto: «${forma}»` : ''}</small></div><button type="button" class="icono fav" data-a="fav" data-p="${w.en}" aria-pressed="${!!E.p.favs[k]}" aria-label="Guardar palabra">${ico('star')}</button></div>
    ${v ? html`<p class="fp-v" lang="en"><span>${v[0]}</span><span>${v[1]}</span><span>${v[2]}</span></p>` : ''}
    ${w.ej.map(([a, b]) => html`<div class="ejemplo">${altavoz(a, 'Escuchar el ejemplo')}<div><b lang="en">${a}</b><span>${b}</span></div></div>`)}
    ${f ? html`<div class="fallo"><p class="mal">${ico('x')}<span>Falso amigo: ${f[2]} se dice <b lang="en">${f[3]}</b></span></p></div>` : ''}
    ${p ? html`<p class="ayuda">Aciertos: ${p.ok}. Fallos: ${p.no}. ${p.c >= 4 ? 'Dominada.' : p.v <= hoyN() ? 'Toca repasarla.' : `Próximo repaso: ${bonita(new Date(deDia(p.v) + 'T12:00'))}.`}</p>` : ''}` });
}

/* ----- Bienvenida ----- */
function bienvenida(paso = 0, d = { nombre: '', avatar: 'coral', meta: 30 }) {
  document.body.classList.add('sin-marco');
  const v = $('#vista'), hay = Object.keys(E.raiz.perfiles).length;
  const P = [
    html`<div class="bv bv-0"><div class="bv-a">${escena()}</div><div class="bv-b">${logo()}<h1>Aprende inglés paso a paso, desde cero hasta avanzado</h1><p>Lecciones cortas con explicaciones en español. Gratis, sin cuenta y también sin conexión.</p><button type="button" class="btn grande" data-s>Empezar</button><button type="button" class="enlace" data-a="importa">Ya tengo una copia de seguridad</button>${hay ? html`<button type="button" class="enlace" data-a="cancela-nuevo">Cancelar</button>` : ''}<input type="file" id="archivo" accept=".json,application/json" hidden></div></div>`,
    html`<form class="bv bv-f"><h1>¿Cómo te llamas?</h1><p>Solo se guarda en este dispositivo.</p><input class="campo" id="nom" maxlength="24" value="${d.nombre}" autocomplete="given-name" aria-label="Tu nombre" placeholder="Tu nombre" required><fieldset><legend>Elige el color de tu camarón</legend><div class="elige">${VARIANTES.filter((x) => !x.precio).map((x) => html`<label><input type="radio" name="av" value="${x.id}" ${crudo(x.id === d.avatar ? 'checked' : '')}><span>${camaron('', x.id)}${x.nombre}</span></label>`)}</div></fieldset><button class="btn grande">Continuar</button></form>`,
    html`<form class="bv bv-f"><h1>¿Cuánto quieres estudiar al día?</h1><p>Puedes cambiarlo después en Ajustes.</p><div class="lista-o">${METAS.map(([n, t, s]) => html`<label><input type="radio" name="me" value="${n}" ${crudo(n === d.meta ? 'checked' : '')}><span><b>${t}</b><small>${s}</small></span></label>`)}</div><button class="btn grande">Continuar</button></form>`,
    html`<div class="bv bv-f"><h1>¿Por dónde empezamos, ${d.nombre}?</h1><p>Si ya sabes algo de inglés, la prueba te ahorra lo que dominas.</p><div class="lista-b"><button type="button" data-i="cero">${ico('sparkles')}<span><b>Desde cero</b><small>Empiezas en A1, con lo más básico</small></span></button><button type="button" data-i="prueba">${ico('target')}<span><b>Hacer la prueba de nivel</b><small>Hasta 25 preguntas, unos 5 minutos</small></span></button><button type="button" data-i="elige">${ico('list-checks')}<span><b>Elegir mi nivel</b><small>Ya sé cuál me corresponde</small></span></button></div></div>`,
  ];
  pinta(v, html`${paso ? html`<div class="bv-n"><button type="button" class="icono" data-atras aria-label="Atrás">${ico('arrow-left')}</button>${barraMini(paso, 3, `Paso ${paso} de 3`)}</div>` : ''}${P[paso]}`);
  $('[data-atras]', v)?.addEventListener('click', () => bienvenida(paso - 1, d));
  $('[data-s]', v)?.addEventListener('click', () => bienvenida(1, d));
  $('form', v)?.addEventListener('submit', (e) => { e.preventDefault(); if (paso === 1) { d.nombre = $('#nom').value.trim(); d.avatar = $('[name=av]:checked').value; if (!d.nombre) return $('#nom').focus(); } else d.meta = +$('[name=me]:checked').value; bienvenida(paso + 1, d); });
  const crea = () => { const p = perfilNuevo(d.nombre, d.avatar, d.meta); E.raiz.perfiles[p.id] = p; activa(p.id); document.body.classList.remove('sin-marco'); };
  $$('[data-i]', v).forEach((b) => b.onclick = async () => {
    if (b.dataset.i === 'elige') {
      const n = await dialogo({ titulo: 'Elige tu nivel', cuerpo: html`<p>Los niveles anteriores quedan abiertos para repasar.</p>`, clase: 'niveles-d', botones: NIVELES.map((x) => [x.id, `${x.id}: ${x.nombre}`, 'btn suave']) });
      if (!n) return; crea(); fijaNivel(n); guarda(); ve('aprender');
    } else { crea(); if (b.dataset.i === 'prueba') ACC.ubica(); else ve('aprender'); }
  });
  if (paso) $('h1', v).setAttribute('tabindex', '-1'), ($('#nom', v) || $('h1', v)).focus();
}
function fijaNivel(n) { const i = NIVELES.findIndex((x) => x.id === n); E.p.nivel = E.p.ver = n; E.p.abiertos = [...new Set([...E.p.abiertos, ...NIVELES.slice(0, i + 1).map((x) => x.id)])]; }
