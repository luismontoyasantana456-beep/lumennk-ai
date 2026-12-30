import path from 'node:path';
import { openDb } from '../server/db.js';
import { createAI } from '../server/ai.js';
import { createApp } from '../server/app.js';
import { readSettings, siteConfig } from './ajustes.js';
import { createSite } from './sitio.js';

const { s, problems } = readSettings();
if (problems.length) { console.error('\nLumennk no puede iniciar:\n' + problems.map((p) => `  - ${p}`).join('\n') + '\n'); process.exit(1); }
const config = siteConfig(s), db = openDb(path.join(s.dataDir, 'lumennk.db')), site = await createSite({ db, s });
const app = createApp({ db, config, site, ai: createAI(config, { onUsage: site.onUsage }) });
const server = app.listen(s.port, s.https ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`Lumennk público en ${s.url}`);
  if (!config.apiKey()) console.warn('Falta ANTHROPIC_API_KEY: la IA no responderá.');
  if (!site.pay.ready()) console.warn('Falta conectar Mercado Pago: el botón de pago no aparece.');
});
const tick = () => site.tick().catch((e) => console.error('[play]', e.message));
setTimeout(tick, 20_000).unref(); setInterval(tick, 60 * 60_000).unref();
// Al actualizar el sitio: deja terminar las respuestas en curso y cierra bien la base de datos.
process.on('SIGTERM', () => { server.close(() => { db.close(); process.exit(0); }); server.closeIdleConnections(); setTimeout(() => { server.closeAllConnections(); }, 25_000).unref(); });
