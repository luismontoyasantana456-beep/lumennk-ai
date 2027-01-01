/* ---------- Voz, micrófono y efectos ---------- */
const Audio2 = { voces: [], ctx: null, fallo: false, turno: 0 };
const hayTTS = () => 'speechSynthesis' in window && !Audio2.fallo && (!Audio2.voces.length || Audio2.voces.some((v) => /^en/i.test(v.lang)));
if ('speechSynthesis' in window) {
  const lee = () => { Audio2.voces = speechSynthesis.getVoices(); };
  lee(); speechSynthesis.addEventListener?.('voiceschanged', lee);
}
function vozPara(acento, otra) {
  const en = Audio2.voces.filter((v) => /^en/i.test(v.lang)), ex = en.filter((v) => v.lang.replace('_', '-') === acento);
  const l = (ex.length ? ex : en).sort((a, b) => b.localService - a.localService);
  return otra && l.length > 1 ? l[1] : l[0];
}
/** Pronuncia un texto. `el` recibe la clase «sonando» mientras dura. */
function di(texto, { lento = false, el = null, otra = false, voz = '' } = {}) {
  if (!hayTTS()) { aviso('Este navegador no tiene una voz en inglés instalada. Puedes añadirla en los ajustes de tu dispositivo.', 'circle-alert'); return Promise.resolve(false); }
  calla();
  const turno = ++Audio2.turno;
  return new Promise((listo) => {
    const u = new SpeechSynthesisUtterance(texto.replace(/___/g, '…')), a = voz || E.p?.cfg.acento || 'en-US', v = vozPara(a, otra);
    u.lang = v?.lang || a; if (v) u.voice = v;
    u.rate = (E.p?.cfg.ritmo || 1) * (lento ? 0.6 : 0.95);
    let vivo = false, hecho = false;
    const fin = (ok) => { if (hecho) return; hecho = true; clearTimeout(reloj); el?.classList.remove('sonando'); listo(ok); };
    u.onstart = () => { vivo = true; if (turno === Audio2.turno) el?.classList.add('sonando'); };
    u.onend = () => fin(true);
    u.onerror = (e) => { if (!vivo && !['interrupted', 'canceled', 'not-allowed'].includes(e.error)) sinVoz(); fin(false); };
    // Algunos navegadores aceptan la orden y nunca suenan: se avisa en lugar de dejar esperando.
    const reloj = setTimeout(() => { if (!vivo && turno === Audio2.turno && !speechSynthesis.speaking) { sinVoz(); fin(false); } }, 4000);
    speechSynthesis.speak(u);
  });
}
function sinVoz() { if (Audio2.fallo) return; Audio2.fallo = true; aviso('No se pudo reproducir la voz en este dispositivo. Los ejercicios de escucha se cambiarán por ejercicios escritos.', 'circle-alert'); }
function calla() { if ('speechSynthesis' in window) speechSynthesis.cancel(); $$('.sonando').forEach((e) => e.classList.remove('sonando')); }

/** Botón de pronunciación. */
const altavoz = (t, etiqueta = 'Escuchar', cls = '') => html`<button type="button" class="icono voz ${cls}" data-di="${t}" aria-label="${etiqueta}">${ico('volume-2')}</button>`;

/* Efectos: notas de trompeta de 8 bits */
function notas(lista, vol = 0.05) {
  if (!E.p?.cfg.sonido) return;
  try {
    const C = Audio2.ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (C.state === 'suspended') C.resume();
    let t = C.currentTime + 0.01;
    for (const [f, d] of lista) {
      const o = C.createOscillator(), g = C.createGain();
      o.type = 'square'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
      o.connect(g).connect(C.destination); o.start(t); o.stop(t + d + 0.02); t += d * 0.8;
    }
  } catch { /* sin audio, la app sigue igual */ }
}
const son = {
  bien: () => notas([[659, 0.1], [988, 0.2]]), mal: () => notas([[220, 0.14], [175, 0.24]], 0.04), toca: () => notas([[523, 0.05]], 0.025),
  fin: () => notas([[523, 0.12], [659, 0.12], [784, 0.12], [1047, 0.4]]), nivel: () => notas([[392, 0.12], [523, 0.12], [659, 0.12], [784, 0.2], [659, 0.1], [1047, 0.5]]),
};

/* Reconocimiento de voz del navegador, solo si existe y la persona lo acepta */
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
const hayRec = () => !!Rec && E.p?.cfg.voz === 'auto';
function escucha(alParcial) {
  let r;
  const promesa = new Promise((ok, no) => {
    r = new Rec(); r.lang = E.p.cfg.acento; r.interimResults = true; r.maxAlternatives = 4; r.continuous = false;
    let final = null;
    r.onresult = (e) => { const x = e.results[e.results.length - 1]; if (x.isFinal) final = [...x].map((a) => a.transcript); else alParcial?.(x[0].transcript); };
    r.onerror = (e) => no(new Error(e.error));
    r.onend = () => final ? ok(final) : no(new Error('no-speech'));
    r.start();
  });
  return { promesa, para: () => r.stop() };
}
/** Graba la propia voz para compararla con el modelo. El audio nunca sale del dispositivo ni se guarda. */
async function graba() {
  const s = await navigator.mediaDevices.getUserMedia({ audio: true }), m = new MediaRecorder(s), t = [];
  m.ondataavailable = (e) => t.push(e.data);
  const fin = new Promise((ok) => { m.onstop = () => { s.getTracks().forEach((x) => x.stop()); ok(new Blob(t, { type: m.mimeType })); }; });
  m.start();
  return { para: () => { if (m.state !== 'inactive') m.stop(); return fin; } };
}
const hayGrab = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
