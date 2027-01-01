/* Une las fuentes de src/ en un solo archivo autónomo: english/index.html
   Uso: node english/construir.mjs            escribe el archivo
        node english/construir.mjs --revisar  falla si index.html no está al día */
import { readFileSync as lee, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const aqui = new URL('./', import.meta.url), src = new URL('src/', aqui);
const txt = (r) => lee(new URL(r, src), 'utf8');

export function construye() {
  const fuente = (f, familia, peso) => `@font-face{font-family:${familia};font-weight:${peso};font-display:swap;src:url(data:font/woff2;base64,${lee(new URL(`fuentes/${f}.woff2`, src)).toString('base64')}) format("woff2")}`;
  const css = [
    fuente('poppins-latin-600-normal', 'Poppins', 600), fuente('poppins-latin-700-normal', 'Poppins', 700),
    fuente('atkinson-hyperlegible-latin-400-normal', "'Atkinson Hyperlegible'", 400), fuente('atkinson-hyperlegible-latin-700-normal', "'Atkinson Hyperlegible'", 700), txt('estilos.css'),
  ].join('\n');
  const js = `'use strict';\n(() => {\nconst ICONOS = ${JSON.stringify(JSON.parse(txt('iconos.json')))};\n${readdirSync(new URL('js/', src)).filter((f) => f.endsWith('.js')).sort().map((f) => txt('js/' + f)).join('\n')}\n})();`;
  const camaron = txt('js/03-arte.js').match(/const CAMARON = "((?:[^"\\]|\\.)*)"/)[1].replace(/\\"/g, '"');
  const favicon = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="1 2 32 32" shape-rendering="crispEdges">${camaron}</svg>`).replace(/%20/g, ' ').replace(/%3D/g, '=').replace(/%3A/g, ':').replace(/%2F/g, '/').replace(/%22/g, "'");
  const contenido = ['a1', 'a2', 'b1', 'b2', 'c1', 'extra'].map((c) => `<script type="text/plain" id="c-${c}">\n${txt(`contenido/${c}.txt`).trim()}\n</script>`).join('\n');
  for (const [n, t] of [['JS', js], ['contenido', contenido.replace(/<\/?script[^>]*>/g, '')]]) if (/<\/?script|<!--/i.test(t)) throw new Error(`${n} contiene una etiqueta que rompería el documento`);
  const partes = { FAVICON: favicon, CSS: css, CONTENIDO: contenido, JS: js };
  return txt('plantilla.html').replace(/\{\{(\w+)\}\}/g, (_, k) => partes[k]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const destino = new URL('index.html', aqui), h = construye();
  if (process.argv.includes('--revisar')) {
    if (!existsSync(destino) || lee(destino, 'utf8') !== h) { console.error('english/index.html no está al día. Ejecuta: node english/construir.mjs'); process.exit(1); }
    console.log('english/index.html está al día.');
  } else { writeFileSync(destino, h); console.log(`english/index.html: ${(Buffer.byteLength(h) / 1024).toFixed(0)} KB`); }
}
