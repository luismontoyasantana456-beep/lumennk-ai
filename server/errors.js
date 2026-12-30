import Anthropic from '@anthropic-ai/sdk';

export class UserError extends Error {
  constructor(message, status = 400, code) { super(message); this.status = status; this.code = code; }
}

/** En la versión pública, el estudiante no ve problemas de la clave o del saldo: esos los resuelve quien administra. */
export function explain(err, site = false) {
  if (err instanceof UserError) return { status: err.status, message: err.message, code: err.code };
  if (site && err instanceof Anthropic.APIError && ([401, 403, 404].includes(err.status) || /credit balance/i.test(err.message))) {
    site.aiDown(err.message);
    return { status: 503, message: 'La IA no está disponible en este momento. Inténtalo más tarde.' };
  }
  if (site && err instanceof Anthropic.RateLimitError) return { status: 429, message: 'Hay muchas personas estudiando ahora. Espera un minuto e inténtalo otra vez.' };
  if (err instanceof Anthropic.AuthenticationError) return { status: 502, code: 'api_key', message: 'La clave de IA no es válida o fue revocada. Cámbiala en Ajustes.' };
  if (err instanceof Anthropic.PermissionDeniedError) return { status: 502, code: 'api_key', message: 'Tu clave de IA no tiene permiso para usar este modelo.' };
  if (err instanceof Anthropic.NotFoundError) return { status: 502, message: 'El modelo de IA configurado no está disponible para tu cuenta.' };
  if (err instanceof Anthropic.RateLimitError) return { status: 429, message: 'Llegaste al límite de uso de la IA. Espera un minuto e inténtalo otra vez.' };
  if (err instanceof Anthropic.APIConnectionError) return { status: 502, message: 'No hay conexión con el servicio de IA. Revisa tu internet e inténtalo otra vez.' };
  if (err instanceof Anthropic.APIError) {
    if (/credit balance/i.test(err.message)) return { status: 402, message: 'Tu cuenta de IA no tiene saldo. Agrega créditos en platform.claude.com, sección Billing.' };
    if (err.status === 413 || /too long|too large|pages/i.test(err.message)) return { status: 413, message: 'El documento es demasiado grande para analizarlo. Divídelo en partes más pequeñas.' };
    return { status: 502, message: 'El servicio de IA no pudo responder. Inténtalo otra vez en unos segundos.' };
  }
  if (err?.type === 'entity.too.large') return { status: 413, message: 'El archivo supera el límite de 20 MB.' };
  if (err?.status >= 400 && err?.status < 500) return { status: err.status, message: 'La solicitud no es válida.' };
  return { status: 500, message: 'Ocurrió un error inesperado en Lumennk.' };
}
