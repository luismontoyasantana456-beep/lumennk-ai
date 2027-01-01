// Junta todo el juego en un solo archivo HTML que se abre con doble clic, sin servidor.
// Uso: npm i esbuild (en cualquier carpeta) y luego: node herramientas/unhtml.mjs SALIDA.html RUTA/node_modules/esbuild/lib/main.js
import fs from 'fs'; import path from 'path'; import { fileURLToPath, pathToFileURL } from 'url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), [salida, es] = process.argv.slice(2), { build } = await import(pathToFileURL(path.resolve(es)).href).then(m => m.default || m);
const cambia = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('no encontre una sola vez: ' + a); return s.replace(a, () => b); };
const plug = { name: 'uno', setup(b) {
  b.onLoad({ filter: /js[\\/](datos|mundo)\.js$/ }, a => { let s = fs.readFileSync(a.path, 'utf8');
    if (a.path.endsWith('datos.js')) { s = cambia(s, "new URL('../datos/', import.meta.url).href", "''"); s = cambia(s, 'export async function bajar(url, alBajar) {', `export async function bajar(url, alBajar) {
  { const e = document.getElementById('d-' + url); if (!e) throw new Error('falta ' + url); const t = atob(e.textContent), u = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); if (alBajar) alBajar(u.length); await new Promise(r => setTimeout(r, 0)); return url.endsWith('.png') ? desempaca(u) : u; }`); }
    else s = cambia(s, "new Worker(new URL('./obrero.js', import.meta.url), { type: 'module' })", "new Worker(window.URL_OBRERO || (window.URL_OBRERO = URL.createObjectURL(new Blob([document.getElementById('obrero').textContent], { type: 'text/javascript' }))))");
    return { contents: s, loader: 'js' }; }); } };
const junta = async f => (await build({ entryPoints: [path.join(raiz, 'js', f)], bundle: true, write: false, format: 'iife', target: 'es2022', charset: 'utf8', plugins: [plug] })).outputFiles[0].text.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const juego = await junta('juego.js'), obrero = await junta('obrero.js');
// letras: se incrustan las latinas; si no hay red al construir, quedan las del sistema
let letras = ''; const html0 = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8'), liga = html0.match(/href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/)[1].replace(/&amp;/g, '&');
const css = await (await fetch(liga, { headers: { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36' } })).text(), b64 = {};
for (const q of css.split('/* ').filter(q => q.startsWith('latin */'))) { const u = q.match(/url\((https[^)]+)\)/)[1]; b64[u] = b64[u] || Buffer.from(await (await fetch(u)).arrayBuffer()).toString('base64'); letras += q.slice(8).replace(u, 'data:font/woff2;base64,' + b64[u]); }
let h = html0.replace(/<link rel="(preconnect|stylesheet)" href="https:[^>]+>\n/g, '');
h = cambia(h, '<link rel="stylesheet" href="css/estilo.css">', `<style>${letras}\n${fs.readFileSync(path.join(raiz, 'css/estilo.css'), 'utf8')}</style>`);
if (!letras) throw new Error('no se incrustaron las letras');
const datos = fs.readdirSync(path.join(raiz, 'datos')).map(f => `<script type="text/plain" id="d-${f}">${fs.readFileSync(path.join(raiz, 'datos', f)).toString('base64')}</script>`).join('\n');
h = cambia(h, '<script type="module" src="js/juego.js"></script>', `${datos}\n<script type="text/plain" id="obrero">${obrero}</script>\n<script>${juego}</script>`);
fs.writeFileSync(salida, h); console.log(salida, (fs.statSync(salida).size / 1048576).toFixed(1) + ' MB');
