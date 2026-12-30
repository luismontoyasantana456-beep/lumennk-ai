import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { openDb } from './db.js';
import { createConfig } from './config.js';
import { createAI } from './ai.js';
import { createApp } from './app.js';

const dataDir = process.env.LUMENNK_DATA || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const port = Number(process.env.PORT) || 4321;
const config = createConfig(dataDir);
const app = createApp({ db: openDb(path.join(dataDir, 'lumennk.db')), ai: createAI(config), config });
const url = `http://localhost:${port}`;
const open = () => {
  if (!process.argv.includes('--open')) return;
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
};
// Solo escucha en esta computadora; no queda expuesta a la red.
const server = app.listen(port, '127.0.0.1');
server.on('listening', () => { console.log(`\n  Lumennk está funcionando en ${url}\n  Deja esta ventana abierta. Para apagarlo: Ctrl + C\n`); open(); });
server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') { console.log(`\n  El puerto ${port} ya está en uso. Puede que Lumennk ya esté abierto en ${url}\n  Para usar otro puerto, define PORT (por ejemplo PORT=4322).\n`); open(); process.exit(1); }
  throw e;
});
