// Utilidades WebGL2: contexto, programas, texturas y destinos de dibujo.
export let gl = null;
export const cap = { rz: false, aniso: 0, movil: false, maxTam: 4096, flotante: true };

export function iniciarGL(lienzo) {
  gl = lienzo.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  if (!gl) return null;
  cap.flotante = !!gl.getExtension('EXT_color_buffer_float');
  gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
  const an = gl.getExtension('EXT_texture_filter_anisotropic');
  cap.an = an; cap.aniso = an ? gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 0;
  const cc = gl.getExtension('EXT_clip_control');
  if (cc) { cc.clipControlEXT(cc.LOWER_LEFT_EXT, cc.ZERO_TO_ONE_EXT); cap.rz = true; }
  cap.par = gl.getExtension('KHR_parallel_shader_compile'); cap.reloj = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  cap.maxTam = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const d = gl.getExtension('WEBGL_debug_renderer_info');
  cap.gpu = d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : '';
  cap.movil = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 2 && /Mac/.test(navigator.userAgent));
  return gl;
}

const CAB = () => `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D;
precision highp sampler2DArray; precision highp sampler2DArrayShadow; precision highp samplerCube;
#define RZ ${cap.rz ? 1 : 0}
`;
const comp = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; };
export const progs = [];

/** Crea un programa; los uniformes se asignan con usar(p,{nombre:valor}). */
export function prog(nombre, vs, fs, { def = '', tf = null } = {}) {
  const c = CAB() + def + '\n', p = gl.createProgram();
  const v = comp(gl.VERTEX_SHADER, c + vs), f = comp(gl.FRAGMENT_SHADER, c + (fs || 'void main(){}'));
  gl.attachShader(p, v); gl.attachShader(p, f);
  if (tf) gl.transformFeedbackVaryings(p, tf, gl.INTERLEAVED_ATTRIBS);
  gl.linkProgram(p);
  const P = { nombre, p, v, f, listo: false, u: null, l: null };
  progs.push(P); return P;
}
const PON = {};
function setters() {
  const G = gl;
  Object.assign(PON, {
    [G.FLOAT]: (l, v) => G.uniform1f(l, v), [G.INT]: (l, v) => G.uniform1i(l, v), [G.BOOL]: (l, v) => G.uniform1i(l, v),
    [G.FLOAT_VEC2]: (l, v) => G.uniform2fv(l, v), [G.FLOAT_VEC3]: (l, v) => G.uniform3fv(l, v), [G.FLOAT_VEC4]: (l, v) => G.uniform4fv(l, v),
    [G.INT_VEC2]: (l, v) => G.uniform2iv(l, v), [G.FLOAT_MAT3]: (l, v) => G.uniformMatrix3fv(l, false, v), [G.FLOAT_MAT4]: (l, v) => G.uniformMatrix4fv(l, false, v),
  });
}
const SAMP = new Set();
function preparar(P) {
  const G = gl;
  if (!PON[G.FLOAT]) { setters(); for (const s of [G.SAMPLER_2D, G.SAMPLER_3D, G.SAMPLER_CUBE, G.SAMPLER_2D_ARRAY, G.SAMPLER_2D_SHADOW, G.SAMPLER_2D_ARRAY_SHADOW, G.INT_SAMPLER_2D, G.UNSIGNED_INT_SAMPLER_2D]) SAMP.add(s); }
  if (!G.getProgramParameter(P.p, G.LINK_STATUS)) {
    const e = [G.getShaderInfoLog(P.v), G.getShaderInfoLog(P.f), G.getProgramInfoLog(P.p)].filter(Boolean).join('\n');
    throw new Error('Sombreador ' + P.nombre + ':\n' + e);
  }
  P.u = {}; P.l = {}; let un = 0; G.useProgram(P.p);
  const n = G.getProgramParameter(P.p, G.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const a = G.getActiveUniform(P.p, i), nm = a.name.replace(/\[0\]$/, ''), l = G.getUniformLocation(P.p, a.name);
    if (!l) continue; P.l[nm] = l;
    if (SAMP.has(a.type)) { const k = un; un += a.size; if (a.size > 1) G.uniform1iv(l, Array.from({ length: a.size }, (_, q) => k + q)); else G.uniform1i(l, k); P.u[nm] = t => atar(k, t); }
    else if (a.size > 1 && a.type === G.FLOAT) P.u[nm] = v => G.uniform1fv(l, v); else { const f = PON[a.type]; P.u[nm] = v => f(l, v); }
  }
  const b = G.getUniformBlockIndex(P.p, 'Cuadro'); if (b !== 0xffffffff) G.uniformBlockBinding(P.p, b, 0);
  P.listo = true;
}
export const compilado = P => P.listo || !cap.par || gl.getProgramParameter(P.p, cap.par.COMPLETION_STATUS_KHR);
export function atar(k, t) { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(t.b, t.t); gl.bindSampler(k, t.s || null); }
export function usar(P, u) {
  if (!P.listo) preparar(P);
  gl.useProgram(P.p);
  if (u) for (const k in u) { const f = P.u[k]; if (f) f(u[k]); }
  return P;
}

// ---------- texturas
const F = {
  rgba8: ['RGBA8', 'RGBA', 'UNSIGNED_BYTE'], srgb: ['SRGB8_ALPHA8', 'RGBA', 'UNSIGNED_BYTE'], r8: ['R8', 'RED', 'UNSIGNED_BYTE'], rg8: ['RG8', 'RG', 'UNSIGNED_BYTE'],
  rgba16f: ['RGBA16F', 'RGBA', 'HALF_FLOAT'], rg16f: ['RG16F', 'RG', 'HALF_FLOAT'], r16f: ['R16F', 'RED', 'HALF_FLOAT'], r32f: ['R32F', 'RED', 'FLOAT'], hdr: ['R11F_G11F_B10F', 'RGB', 'UNSIGNED_INT_10F_11F_11F_REV'],
  rgb10: ['RGB10_A2', 'RGBA', 'UNSIGNED_INT_2_10_10_10_REV'], rgba32f: ['RGBA32F', 'RGBA', 'FLOAT'], d32: ['DEPTH_COMPONENT32F', 'DEPTH_COMPONENT', 'FLOAT'], d24: ['DEPTH_COMPONENT24', 'DEPTH_COMPONENT', 'UNSIGNED_INT'], d16: ['DEPTH_COMPONENT16', 'DEPTH_COMPONENT', 'UNSIGNED_SHORT'],
};
/** tex({f:'rgba8',w,h,d,datos,lin,mip,rep,arr,vol}) */
export function tex(o) {
  const G = gl, [fi, fe, ty] = F[o.f].map(k => G[k]), b = o.vol ? G.TEXTURE_3D : o.arr ? G.TEXTURE_2D_ARRAY : G.TEXTURE_2D, t = G.createTexture();
  G.activeTexture(G.TEXTURE15); G.bindTexture(b, t);
  const niv = o.mip ? (o.mip > 1 ? o.mip : Math.floor(Math.log2(Math.max(o.w, o.h))) + 1) : 1;
  if (o.vol || o.arr) { G.texStorage3D(b, niv, fi, o.w, o.h, o.d); if (o.datos) G.texSubImage3D(b, 0, 0, 0, 0, o.w, o.h, o.d, fe, ty, o.datos); }
  else { G.texStorage2D(b, niv, fi, o.w, o.h); if (o.datos) { G.pixelStorei(G.UNPACK_ALIGNMENT, 1); G.texSubImage2D(b, 0, 0, 0, o.w, o.h, fe, ty, o.datos); } }
  const li = o.lin !== false;
  G.texParameteri(b, G.TEXTURE_MAG_FILTER, li ? G.LINEAR : G.NEAREST);
  G.texParameteri(b, G.TEXTURE_MIN_FILTER, niv > 1 ? (li ? G.LINEAR_MIPMAP_LINEAR : G.NEAREST_MIPMAP_NEAREST) : li ? G.LINEAR : G.NEAREST);
  const w = o.rep ? G.REPEAT : G.CLAMP_TO_EDGE; G.texParameteri(b, G.TEXTURE_WRAP_S, w); G.texParameteri(b, G.TEXTURE_WRAP_T, w); if (o.vol) G.texParameteri(b, G.TEXTURE_WRAP_R, w);
  if (o.comp) { G.texParameteri(b, G.TEXTURE_COMPARE_MODE, G.COMPARE_REF_TO_TEXTURE); G.texParameteri(b, G.TEXTURE_COMPARE_FUNC, G.LEQUAL); }
  if (o.aniso && cap.an) G.texParameterf(b, cap.an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(o.aniso, cap.aniso));
  if (o.datos && niv > 1) G.generateMipmap(b);
  return { t, b, w: o.w, h: o.h, d: o.d || 1, niv, f: o.f, fe, ty };
}
export const borrarTex = t => t && gl.deleteTexture(t.t);
export function mips(t) { gl.activeTexture(gl.TEXTURE15); gl.bindTexture(t.b, t.t); gl.generateMipmap(t.b); }
export function sampler(o) {
  const s = gl.createSampler(), G = gl;
  G.samplerParameteri(s, G.TEXTURE_MIN_FILTER, o.lin ? G.LINEAR : G.NEAREST); G.samplerParameteri(s, G.TEXTURE_MAG_FILTER, o.lin ? G.LINEAR : G.NEAREST);
  for (const k of ['S', 'T', 'R']) G.samplerParameteri(s, G['TEXTURE_WRAP_' + k], o.rep ? G.REPEAT : G.CLAMP_TO_EDGE);
  if (o.comp) { G.samplerParameteri(s, G.TEXTURE_COMPARE_MODE, G.COMPARE_REF_TO_TEXTURE); G.samplerParameteri(s, G.TEXTURE_COMPARE_FUNC, G.LEQUAL); }
  return s;
}
export const conSampler = (t, s) => ({ ...t, s });
/** Destino de dibujo: fbo([tex|[tex,capa,mip]...],{prof:tex|[tex,capa]}) */
export function fbo(cs, prof) {
  const G = gl, f = G.createFramebuffer(); G.bindFramebuffer(G.FRAMEBUFFER, f);
  const pon = (a, x) => { const [t, c, m] = Array.isArray(x) ? x : [x]; if (t.b === G.TEXTURE_2D) G.framebufferTexture2D(G.FRAMEBUFFER, a, t.b, t.t, m || 0); else G.framebufferTextureLayer(G.FRAMEBUFFER, a, t.t, m || 0, c || 0); return t; };
  let w = 1, h = 1;
  cs.forEach((x, i) => { const t = pon(G.COLOR_ATTACHMENT0 + i, x), m = Array.isArray(x) ? x[2] || 0 : 0; w = Math.max(1, t.w >> m); h = Math.max(1, t.h >> m); });
  if (prof) { const t = pon(G.DEPTH_ATTACHMENT, prof); if (!cs.length) { w = t.w; h = t.h; } }
  if (cs.length) G.drawBuffers(cs.map((_, i) => G.COLOR_ATTACHMENT0 + i)); else { G.drawBuffers([G.NONE]); G.readBuffer(G.NONE); }
  const e = G.checkFramebufferStatus(G.FRAMEBUFFER); if (e !== G.FRAMEBUFFER_COMPLETE && !G.isContextLost()) console.warn('FBO incompleto', e.toString(16), cs.length);
  return { f, w, h };
}
export const borrarFbo = f => f && gl.deleteFramebuffer(f.f);
export function destino(f, w, h) { gl.bindFramebuffer(gl.FRAMEBUFFER, f ? f.f : null); gl.viewport(0, 0, w || f.w, h || f.h); }

// ---------- triangulo de pantalla completa
export const VS_PANT = `out vec2 uv; void main(){ uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(uv*2.-1.,RZ==1?0.:1.,1.); }`;
let vaoVacio = null;
export function pantalla(P, u, dst, w, h) {
  if (dst !== undefined) destino(dst, w, h);
  usar(P, u); if (!vaoVacio) vaoVacio = gl.createVertexArray();
  gl.bindVertexArray(vaoVacio); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
export function bufer(datos, tipo, uso) { const b = gl.createBuffer(); tipo = tipo || gl.ARRAY_BUFFER; gl.bindBuffer(tipo, b); gl.bufferData(tipo, datos, uso || gl.STATIC_DRAW); return b; }

/** Copia de profundidad entre destinos del mismo tamano. */
export function copiaProf(a, b, n) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b.f); gl.blitFramebuffer(0, 0, n, n, 0, 0, n, n, gl.DEPTH_BUFFER_BIT, gl.NEAREST); }
/** Cronometro de la tarjeta grafica: milisegundos por cuadro, con retraso de unos cuadros. Devuelve 0 si el navegador no lo ofrece. */
export function cronometro() {
  const x = cap.reloj, L = []; let abierta = null, ms = 0, libre = [];
  return { inicia() { if (!x || abierta || L.length > 5) return; abierta = libre.pop() || gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, abierta); }, termina() { if (!abierta) return; gl.endQuery(x.TIME_ELAPSED_EXT); L.push(abierta); abierta = null; while (L.length && gl.getQueryParameter(L[0], gl.QUERY_RESULT_AVAILABLE)) { const q = L.shift(), mal = gl.getParameter(x.GPU_DISJOINT_EXT), v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; libre.push(q); if (!mal && v > .05 && v < 900) ms = ms ? ms + (v - ms) * .12 : v; } }, get ms() { return ms; }, limpia() { ms = 0; } };
}
