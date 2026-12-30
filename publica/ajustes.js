// Configuración de la versión pública. Todo llega por variables de entorno; las claves nunca van en el código.
import { createConfig } from '../server/config.js';

const SAFETY = `Esta plataforma la usan también menores de edad. Mantén un trato respetuoso y contenido apropiado para una escuela; los temas delicados del plan de estudios (reproducción, historia, salud) se explican con enfoque educativo. No generes contenido sexual, no des instrucciones peligrosas y no pidas datos personales como dirección, teléfono o contraseñas. Si alguien expresa que quiere hacerse daño o que sufre violencia, responde con calidez, sugiere hablar con una persona adulta de confianza y menciona que en México la Línea de la Vida (800 911 2000) es gratuita y atiende todo el día, y que en una emergencia se marca 911. Eres una IA: si te lo preguntan, dilo. Si te piden hacer trampa en un examen en curso, ofrece enseñar el tema.`;

export function readSettings(env = process.env) {
  const problems = [], num = (k, d) => { const v = env[k]?.trim() ? Number(env[k]) : d; if (!Number.isFinite(v) || v < 0) problems.push(`${k} debe ser un número.`); return v; };
  const raw = (env.LUMENNK_URL || env.RENDER_EXTERNAL_URL || '').trim().replace(/\/+$/, '');
  const url = URL.canParse(raw) ? new URL(raw) : null;
  if (!url) problems.push('Falta LUMENNK_URL, la dirección de tu sitio (https://…).');
  else if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname)) problems.push('LUMENNK_URL debe empezar con https://.');
  const admin = (env.LUMENNK_ADMIN_CORREO ?? '').trim().toLowerCase(), adminPass = env.LUMENNK_ADMIN_CLAVE ?? '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(admin)) problems.push('Falta LUMENNK_ADMIN_CORREO, tu correo para entrar a administrar.');
  if (adminPass.length < 12) problems.push('LUMENNK_ADMIN_CLAVE debe tener al menos 12 caracteres.');
  const mpToken = (env.MP_ACCESS_TOKEN ?? '').trim(), mpSecret = (env.MP_WEBHOOK_SECRET ?? '').trim();
  if (mpToken && !mpSecret) problems.push('Falta MP_WEBHOOK_SECRET, la clave secreta de los avisos de Mercado Pago.');
  const s = {
    url: url?.origin ?? '', host: url?.host ?? '', https: url?.protocol === 'https:', admin, adminPass, mpToken, mpSecret,
    price: num('LUMENNK_PRECIO', 200), months: 2, trial: 10 * 60_000,
    trialBudget: num('LUMENNK_PRUEBAS_USD_DIA', 5), trialsPerIp: num('LUMENNK_PRUEBAS_POR_RED', 15),
    owner: (env.LUMENNK_RESPONSABLE ?? '').trim(), contact: (env.LUMENNK_CONTACTO ?? '').trim() || admin,
    port: Number(env.PORT) || 4400, dataDir: env.LUMENNK_DATA || new URL('../data-publica', import.meta.url).pathname,
  };
  if (s.price <= 0) problems.push('LUMENNK_PRECIO debe ser mayor que cero.');
  return { s, problems };
}
export const siteConfig = (s) => ({ ...createConfig(s.dataDir), extraSystem: SAFETY });
