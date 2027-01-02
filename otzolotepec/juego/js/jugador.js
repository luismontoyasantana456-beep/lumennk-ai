// Quien camina: cuerpo con choques, escalones, salto, bicicleta y vuelo de dron. Medidas en metros y segundos.
import { suelo } from './terreno.js';
import { dentro } from './plantas.js';

const ALTO = 1.7, ESC = .46, G = 11.5;
export class Jugador {
  constructor(mun, calles) { this.mun = mun; this.calles = calles; this.x = 0; this.n = 0; this.y = 0; this.vx = 0; this.vn = 0; this.vy = 0; this.giro = 0; this.mira = 0; this.enPiso = true; this.modo = 'pie'; this.anda = 0; this.fase = 0; this.tipo = 'tierra'; this.ojoY = 0; this.moviles = []; this.rodada = 0; }
  // altura del piso bajo un punto, sin contar lo que quede más arriba de tope
  piso(x, n, tope = 1e9) {
    const s = suelo(x, n), c = this.calles.en(x, n); let y = s, t = 'tierra'; if (c) { y += c.alto; t = c.zona === 'banqueta' ? 'concreto' : ['asfalto', 'concreto', 'concreto', 'tierra', 'concreto'][this.calles.superficie(c.k)]; }
    for (const p of this.mun.plataformas(x, n)) { if (x < p.x0 || x > p.x1 || n < p.n0 || n > p.n1) continue; const h = typeof p.y === 'function' ? p.y(x, n) : p.y; if (h > tope || h < y - .03) continue; if (dentro(p.pts, x, n)) { y = h; t = p.tipo; } }
    this.tipoPiso = t; return y;
  }
  pon(x, n, giro, y) { this.x = x; this.n = n; this.mun.asegura(x, n); this.y = y === undefined ? this.piso(x, n, suelo(x, n) + 1.6) : this.piso(x, n, y + .5); this.tipo = this.tipoPiso; this.ojoY = this.y; this.vx = this.vn = this.vy = 0; this.enPiso = true; if (giro !== undefined) { this.giro = giro; this.mira = 0; } }
  libera(x, n, y, r) {                            // saca el cuerpo de muros y postes
    for (let k = 0; k < 4; k++) {
      let toca = false;
      for (const s of this.mun.segmentos(x, n)) { if (s[4] > y + ALTO || s[5] < y + ESC) continue; const dx = s[2] - s[0], dn = s[3] - s[1], L = dx * dx + dn * dn || 1e-6, t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (n - s[1]) * dn) / L)), ex = x - s[0] - dx * t, en = n - s[1] - dn * t, d2 = ex * ex + en * en; if (d2 >= r * r) continue; const d = Math.sqrt(d2); if (d < 1e-4) { const l = Math.sqrt(L); x += -dn / l * r; n += dx / l * r; } else { x += ex / d * (r - d); n += en / d * (r - d); } toca = true; }
      for (const c of this.mun.circulos(x, n)) { if (c[3] > y + ALTO || c[4] < y + ESC) continue; const ex = x - c[0], en = n - c[1], R = r + c[2], d = Math.hypot(ex, en); if (d >= R) continue; if (d < 1e-4) x += R; else { x += ex / d * (R - d); n += en / d * (R - d); } toca = true; }
      for (const c of this.moviles) { const ex = x - c.x, en = n - c.n, R = r + c.r, d = Math.hypot(ex, en); if (d >= R || d < 1e-4 || Math.abs(c.y - y) > 2) continue; x += ex / d * (R - d); n += en / d * (R - d); toca = true; }
      if (!toca) break;
    }
    return [x, n];
  }
  // m = { ad: -1..1, la: -1..1, corre, salta, sube }
  avanza(dt, m) {
    const s = Math.sin(this.giro), c = Math.cos(this.giro), l = Math.hypot(m.ad, m.la), k = l > 1 ? 1 / l : 1;
    if (this.modo === 'dron') {
      const v = (m.corre ? 42 : 15) * (1 + Math.max(0, this.y - suelo(this.x, this.n)) * .012), cp = Math.cos(this.mira), a = 1 - Math.exp(-dt * 5); let tx = (s * m.ad * cp + c * m.la) * k * v, tn = (c * m.ad * cp - s * m.la) * k * v, ty = (Math.sin(this.mira) * m.ad * k + (m.sube || 0)) * v; this.vx += (tx - this.vx) * a; this.vn += (tn - this.vn) * a; this.vy += (ty - this.vy) * a; this.x += this.vx * dt; this.n += this.vn * dt; this.y += this.vy * dt; this.limita(); const p = suelo(this.x, this.n); this.y = Math.min(p + 260, Math.max(p + .4, this.y)); this.ojoY = this.y; this.enPiso = false; return;
    }
    const bici = this.modo === 'bici', v = bici ? (m.corre ? 10.5 : 7) : m.corre ? 5.6 : 2.35, a = 1 - Math.exp(-dt * (this.enPiso ? bici ? 2.2 : 11 : 1.6)), tx = (s * m.ad + c * m.la * (bici ? .35 : 1)) * k * v, tn = (c * m.ad - s * m.la * (bici ? .35 : 1)) * k * v; this.vx += (tx - this.vx) * a; this.vn += (tn - this.vn) * a;
    if (m.salta && this.enPiso && !bici) { this.vy = 4.3; this.enPiso = false; }
    const vel = Math.hypot(this.vx, this.vn), pasos = Math.max(1, Math.ceil(vel * dt / .13)), h = dt / pasos, r = bici ? .36 : .27; this.mun.asegura(this.x, this.n);
    for (let i = 0; i < pasos; i++) {
      const x0 = this.x, n0 = this.n, q = this.libera(x0 + this.vx * h, n0 + this.vn * h, this.y, r), p = this.piso(q[0], q[1], this.y + ESC + .04); this.x = q[0]; this.n = q[1]; const ti = this.tipoPiso;
      if (this.enPiso) { if (p > this.y - .6) { this.y = p; this.tipo = ti; } else { this.enPiso = false; this.vy = 0; } }
      if (!this.enPiso) { this.vy -= G * h; this.y += this.vy * h; if (this.vy <= 0 && this.y <= p) { this.y = p; this.enPiso = true; this.tipo = ti; this.cae = -this.vy; this.vy = 0; } }
    }
    this.limita(); this.anda = Math.hypot(this.vx, this.vn); if (this.enPiso && this.anda > .3) { const z = bici ? 0 : this.anda * dt / (this.anda > 3.6 ? 1.02 : .74); this.fase += z; } this.rodada += this.anda * dt; const d = this.y - this.ojoY; this.ojoY += d * (1 - Math.exp(-dt * (Math.abs(d) > 1.2 ? 40 : 13)));
  }
  limita() { this.x = Math.min(1545, Math.max(-1575, this.x)); this.n = Math.min(1975, Math.max(-1975, this.n)); }
  // ¿hay un muro entre dos puntos? regresa la fracción libre
  libre(x0, n0, y0, x1, n1, y1) { const L = Math.hypot(x1 - x0, n1 - n0), k = Math.max(2, Math.ceil(L / .22)); for (let i = 1; i <= k; i++) { const t = i / k, x = x0 + (x1 - x0) * t, n = n0 + (n1 - n0) * t, y = y0 + (y1 - y0) * t; if (y < suelo(x, n) + .25) return (i - 1) / k; for (const s of this.mun.segmentos(x, n)) { if (s[4] > y + .1 || s[5] < y - .1) continue; const dx = s[2] - s[0], dn = s[3] - s[1], LL = dx * dx + dn * dn || 1e-6, u = Math.max(0, Math.min(1, ((x - s[0]) * dx + (n - s[1]) * dn) / LL)); if (Math.hypot(x - s[0] - dx * u, n - s[1] - dn * u) < .2) return (i - 1) / k; } } return 1; }
}

// teclado, ratón y dedos
export class Entrada {
  constructor(lienzo, ui) {
    this.t = new Set(); this.ui = ui; this.lz = lienzo; this.dx = 0; this.dy = 0; this.palanca = { a: 0, l: 0, id: null }; this.ojo = null; this.sens = 1; this.activa = false; this.candado = false; this.sinCandado = false; this.toque = matchMedia('(pointer: coarse)').matches; this.boton = {};
    addEventListener('keydown', e => { if (e.target instanceof Element && e.target.closest('input,select,textarea')) return; if (!this.activa) { ui.tecla(e.code, e); return; } if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (!e.repeat) { this.t.add(e.code); ui.tecla(e.code, e); } });
    addEventListener('keyup', e => this.t.delete(e.code)); addEventListener('blur', () => this.suelta());
    document.addEventListener('pointerlockchange', () => { const c = document.pointerLockElement === lienzo; if (this.candado && !c) ui.perdioCandado(); this.candado = c; });
    document.addEventListener('mousemove', e => { if (this.candado && this.activa) { this.dx += Math.max(-180, Math.min(180, e.movementX)); this.dy += Math.max(-180, Math.min(180, e.movementY)); } });
    lienzo.addEventListener('pointerdown', e => { if (!this.activa) return; if (e.pointerType === 'mouse') { if (!this.candado && !this.sinCandado) this.pideCandado(); this.ojo = { id: e.pointerId, x: e.clientX, y: e.clientY, raton: true }; return; } this.toque = true; ui.conDedos(); e.preventDefault(); try { lienzo.setPointerCapture(e.pointerId); } catch { /* sin captura */ } if (e.clientX < innerWidth * .46 && this.palanca.id === null) { this.palanca = { a: 0, l: 0, id: e.pointerId, x: e.clientX, y: e.clientY }; ui.palanca(e.clientX, e.clientY, 0, 0); } else this.ojo = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
    lienzo.addEventListener('pointermove', e => { if (!this.activa) return; if (e.pointerId === this.palanca.id) { const R = 58; let x = e.clientX - this.palanca.x, y = e.clientY - this.palanca.y; const d = Math.hypot(x, y); if (d > R) { x *= R / d; y *= R / d; } this.palanca.l = x / R; this.palanca.a = -y / R; ui.palanca(this.palanca.x, this.palanca.y, x, y); } else if (this.ojo && e.pointerId === this.ojo.id) { if (this.ojo.raton && (this.candado || !(e.buttons & 1))) return; const k = this.ojo.raton ? 1.3 : 2.1; this.dx += (e.clientX - this.ojo.x) * k; this.dy += (e.clientY - this.ojo.y) * k; this.ojo.x = e.clientX; this.ojo.y = e.clientY; } });
    const fin = e => { if (e.pointerId === this.palanca.id) { this.palanca = { a: 0, l: 0, id: null }; ui.palanca(); } if (this.ojo && e.pointerId === this.ojo.id) this.ojo = null; }; lienzo.addEventListener('pointerup', fin); lienzo.addEventListener('pointercancel', fin); lienzo.addEventListener('contextmenu', e => e.preventDefault());
    lienzo.addEventListener('wheel', e => { if (this.activa) ui.rueda(Math.sign(e.deltaY)); }, { passive: true });
  }
  async pideCandado() { if (this.toque || this.sinCandado) return; const no = () => { this.fallas = (this.fallas || 0) + 1; if (this.fallas > 3) this.sinCandado = true; }; try { if (!this.lz.requestPointerLock) { this.sinCandado = true; return; } const p = this.lz.requestPointerLock(); if (p && p.then) await p.then(() => { this.fallas = 0; }, no); } catch { no(); } }
  suelta() { this.t.clear(); this.palanca = { a: 0, l: 0, id: null }; this.ojo = null; this.boton = {}; this.ui.palanca(); }
  // estado de movimiento del cuadro
  lee() {
    const t = this.t, q = (...k) => k.some(c => t.has(c)) ? 1 : 0, P = this.palanca; let ad = q('KeyW', 'ArrowUp') - q('KeyS', 'ArrowDown'), la = q('KeyD') - q('KeyA'); this.dx += (q('ArrowRight') - q('ArrowLeft')) * 9; const z = Math.hypot(P.a, P.l); if (z > .12) { ad += P.a; la += P.l; }
    const r = { ad, la, corre: !!(q('ShiftLeft', 'ShiftRight') || z > .93), salta: !!(q('Space') || this.boton.salta), sube: q('Space') + (this.boton.salta ? 1 : 0) - q('KeyC', 'ControlLeft'), dx: this.dx * this.sens, dy: this.dy * this.sens }; this.dx = this.dy = 0; return r;
  }
}
