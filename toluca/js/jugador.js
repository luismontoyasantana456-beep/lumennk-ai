// Tu personaje: cuerpo visible, postura segun lo que haces y camara detras del hombro (o en primera persona).
import { lim, acerca, angDif, TAU } from './mate.js';

/** personajes para escoger en Ajustes: modelo y nombre */
export const PERSONAJES = [[6, 'Muchacho de sudadera'], [5, 'Muchacho de gorra'], [4, 'Muchacho de chamarra roja'], [3, 'Muchacho de playera'], [2, 'Hombre de camisa azul'], [0, 'Hombre de mezclilla y gorra'], [1, 'Hombre de chaleco'], [7, 'Hombre de camisa blanca'], [12, 'Muchacha de sudadera'], [10, 'Mujer de saco y botas'], [9, 'Mujer de saco rosa'], [11, 'Mujer de saco largo'], [13, 'Mujer de suéter'], [14, 'Mujer de blusa azul'], [15, 'Mujer de traje']];

export function crearJugador(R, F, G, P, J, W) {
  const Y = { h: null, yaw: 0, dist: 2.8, zoom: 1, sx: 0, sy: 0, sz: 0, hom: .4, aire: 0, baja: 0, parado: 0, gesto: null, pie: [false, false], ladeo: 0, incl: 0, gi: 0, primera: false }, DOB = new Float32Array(22), s0 = { y: 0, m: 0, d: null };
  let g0 = -1, clip = '';
  /** aspecto: numero de modelo de Rocketbox */
  Y.viste = g => { if (!G.hay) return; let i = G.av.findIndex(a => a.g === g); if (i < 0) i = G.av.findIndex(a => a.g === 6); if (i < 0) i = 0; if (Y.h) G.quita(Y.h); const A = G.av[i], m = A.s === 'm', mo = [6, 5, 4, 3, 12].includes(A.g); Y.h = G.nueva({ av: i, x: P.x, y: P.y, z: P.z, yaw: Y.yaw, esc: m ? .945 : .92, piel: [...(A.pm[0] || A.pm[1] || [.45, .28, .18])], pelo: 1, acc: mo ? [{ n: 'mochila', c: [.03, .045, .09, 1], c2: [.02, .02, .025, 1] }] : [], esPro: true }); if (Y.h) { Y.h.dobla = DOB; Y.s = m ? 'm_' : 'f_'; clip = ''; } g0 = A.g; G.viste(i).catch(() => {}); };
  Y.aspecto = () => Y.h; Y.cual = () => g0;
  const toca = (n, v, fu, t) => { clip = n; G.pon(Y.h, Y.s + n, v, fu, t); }, cel = on => { const a = Y.h.acc, k = a.indexOf('celular'); if (on && k < 0) a.push('celular'); if (!on && k >= 0) a.splice(k, 1); };
  Y.llega = yaw => { Y.yaw = yaw; Y.sx = P.x; Y.sy = P.y; Y.sz = P.z; Y.cae = 0; Y.parado = 0; if (Y.h) Y.h.ant = null; };
  /** postura y posicion del cuerpo. pide: hay una direccion pedida */
  Y.paso = (dt, ver, corre) => {
    const h = Y.h; P.pies = !!h; if (!h) return; if (!ver) { h.oculto = true; return; } h.oculto = false; const v = P.vel, A = G.av[h.av], k0 = h.esc * A.pierna, mo = v > .25;
    // rumbo del cuerpo: hacia donde se mueve; en primera persona, hacia donde mira
    const me = Y.primera ? J.yaw : mo ? Math.atan2(P.vx, -P.vz) : Y.yaw, di = angDif(Y.yaw, me), gi = lim(di * (v > 3 ? 11 : 9), -11, 11); Y.yaw = (Y.yaw + (Math.abs(gi * dt) > Math.abs(di) ? di : gi * dt)) % TAU; Y.gi = acerca(Y.gi, mo ? gi : 0, 7, dt);
    if (!P.suelo) Y.cae = (Y.cae || 0) + dt; else { if (Y.cae > .12) Y.baja = Math.min(1, .35 + P.cayo * .09 + Y.cae * .25); Y.cae = 0; } const al = !P.suelo && (P.salto || Y.cae > .22) ? 1 : 0; Y.aire = acerca(Y.aire, al, al ? 9 : 14, dt); if (P.suelo) P.salto = false; Y.baja = acerca(Y.baja, 0, 7, dt);
    const c = n => { const q = G.clips[G.CI[Y.s + n]]; return q.v * k0 / q.pierna; };
    if (mo || al) { Y.parado = 0; if (Y.gesto) { cel(false); Y.gesto = null; } const u = Math.max(v, .4), n = u > 4.3 ? 'run_fast_01' : u > 2.35 ? 'run_neutral_01' : u > 1.5 ? 'walk_fast_01' : 'walk_neutral_02'; toca(n, al ? .25 : lim(u / c(n), .45, 1.75), .2); }
    else { Y.parado += dt; if (!Y.gesto) { if (clip !== 'idle_neutral_01') toca('idle_neutral_01', 1, .3); if (Y.parado > 14) { const q = Math.random(), f = R.lluvia > .15; Y.gesto = q < .4 && !f ? 'cell_phone_textmessage' : q < .75 ? 'idle_look_around_01' : 'idle_waiting_01'; if (Y.gesto[0] === 'c') cel(true); toca(Y.gesto, 1, .5); Y.fin = R.t + 9 + Math.random() * 6; } } else if (R.t > Y.fin) { cel(false); Y.gesto = null; Y.parado = 2; } }
    // dobleces del cuerpo: en el aire recoge las piernas, al caer las flexiona
    const a = Y.aire, b = Y.baja; DOB[14] = -.55 * a - .5 * b; DOB[18] = -.25 * a - .5 * b; DOB[15] = .75 * a + 1 * b; DOB[19] = .95 * a + 1 * b; DOB[16] = DOB[20] = -.05 * a - .5 * b; DOB[1] = .12 * a + .22 * b; DOB[7] = DOB[11] = -.35 * a; DOB[8] = DOB[12] = -.3 * a;
    Y.ladeo = acerca(Y.ladeo, lim(Y.gi * v * .0085, -.2, .2), 8, dt); Y.incl = acerca(Y.incl, v > 2.4 ? lim(.02 + ((v - (Y.va || v)) / Math.max(dt, .004)) * .006, -.1, .14) : 0, 5, dt); Y.va = v; h.incl = Y.incl; h.ladeo = Y.ladeo;
    h.x = P.x; h.z = P.z; h.y = Y.yy = Math.abs(P.y - (Y.yy ?? P.y)) > 1.2 || !P.suelo ? P.y : acerca(Y.yy ?? P.y, P.y, 20, dt); h.y -= .09 * b * h.esc; h.yaw = Y.yaw;
    // la cabeza acompana la vista
    const g = -angDif(Y.yaw, J.yaw), q = Math.abs(g) < 1.7 && !Y.gesto ? lim(g, -1.05, 1.05) : 0; h.mira = acerca(h.mira || 0, q * (v > 3 ? .5 : .8), 6, dt); h.alza = acerca(h.alza || 0, q || Math.abs(g) < .1 ? lim(J.pit * .5, -.45, .4) : 0, 6, dt); h.soloSombra = Y.primera || Y.pega;
    // pisadas: cuando cada pie vuelve a tocar el piso
    if (h.pies) for (let i = 0; i < 2; i++) { const y = h.pies[i]; if (y > .15) Y.pie[i] = true; else if (y < .125 && Y.pie[i]) { Y.pie[i] = false; if (P.suelo && v > .5) P.paso = Math.floor(P.paso) + 1.001; } }
  };
  /** camara detras del hombro; mx,my: giro del raton; zz: rueda */
  Y.camara = (cam, dt, zz) => {
    if (zz) Y.zoom = lim(Y.zoom * 1.12 ** zz, .5, 2.3); const v = P.vel, co = lim((v - 2.6) / 3); if (Math.hypot(P.x - Y.sx, P.z - Y.sz) > 3) { Y.sx = P.x; Y.sz = P.z; Y.sy = P.y; Y.dist = 2.6 * Y.zoom; }
    Y.sx = acerca(Y.sx, P.x, 15, dt); Y.sz = acerca(Y.sz, P.z, 15, dt); Y.sy = Math.abs(P.y - Y.sy) > 2.5 ? P.y : acerca(Y.sy, P.y, P.suelo ? 11 : 16, dt); const s = Math.sin(J.yaw), k = -Math.cos(J.yaw), pi = J.pit, cp = Math.cos(pi), sp = Math.sin(pi), e = Y.h ? Y.h.esc / .945 : 1, oy = Y.sy + 1.5 * e + .06 * (1 - co);
    // hombro derecho, si no hay pared de ese lado
    const ho = .4 * lim(Y.zoom * 1.3, .5, 1.25); let m = F.rayo(Y.sx, Y.sz, Y.sx - k * (ho + .3), Y.sz + s * (ho + .3), oy) * (ho + .3) - .3; Y.hom = acerca(Y.hom, lim(m, -.1, ho), m < Y.hom ? 25 : 5, dt); const px = Y.sx - k * Y.hom, pz = Y.sz + s * Y.hom;
    // distancia: se acerca si hay muro, techo o piso de por medio
    const di = (2.35 + .55 * co) * Y.zoom, dx = -s * cp, dy = -sp, dz = -k * cp; let t = 1; for (const w of [0, -.22, .22]) for (const q of [.5, 1]) { const f = F.rayo(px, pz, px + (dx * di - k * w) * q, pz + (dz * di + s * w) * q, oy + dy * di * q); if (f < 1) t = Math.min(t, f * q - (w ? .03 : .06)); } let d = Math.max(.15, t < 1 ? t * di - .16 : di);
    for (let i = 1; i <= 6; i++) { const q = d * i / 6, x = px + dx * q, z = pz + dz * q, y = oy + dy * q, o = F.suelo(x, z, y + .3, s0).y; if (o > y - .2) { if (o > Y.sy + 1.4) { d = Math.max(.15, d * (i - 1) / 6 - .1); break; } const f = dy < -.02 ? lim((oy - o - .2) / -dy / q) : 1; if (f < 1) { d = Math.max(.3, q * f); break; } } }
    Y.dist = d < Y.dist ? acerca(Y.dist, d, 26, dt) : acerca(Y.dist, d, 3.2, dt); cam.x = px + dx * Y.dist; cam.y = oy + dy * Y.dist + .04; cam.z = pz + dz * Y.dist; const o = F.suelo(cam.x, cam.z, cam.y + .25, s0).y; if (o < Y.sy + 1.3) cam.y = Math.max(cam.y, o + .2); cam.yaw = J.yaw; cam.pit = pi; Y.pega = Math.hypot(cam.x - P.x, cam.z - P.z) < .5 && cam.y < P.y + 2; return co;
  };
  return Y;
}
