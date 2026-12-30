import fs from 'node:fs';
import path from 'node:path';

// La clave de IA vive solo en el servidor: variable de entorno o data/config.json (permisos 600).
export function createConfig(dataDir) {
  fs.mkdirSync(path.join(dataDir, 'uploads'), { recursive: true, mode: 0o700 });
  const file = path.join(dataDir, 'config.json');
  const read = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; } };
  return {
    dataDir,
    model: process.env.LUMENNK_MODEL || 'claude-opus-5-6',
    apiKey: () => process.env.ANTHROPIC_API_KEY || read().apiKey || null,
    keyFromEnv: () => Boolean(process.env.ANTHROPIC_API_KEY),
    saveApiKey(apiKey) {
      fs.writeFileSync(file, JSON.stringify({ ...read(), apiKey }), { mode: 0o600 });
      fs.chmodSync(file, 0o600);
    },
  };
}
