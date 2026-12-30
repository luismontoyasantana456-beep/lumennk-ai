// Conexión con Claude y con el conector TinyFish. Usa la cuenta de quien abre la página: aquí no hay claves.
export class UserError extends Error { constructor(message, code) { super(message); this.code = code; } }

const caps = {};
/** Capacidad de la página o null si no está disponible aquí. */
export const use = (name) => caps[name] ??= Promise.resolve(globalThis.claude?.use?.(name) ?? null).catch(() => null);

const MESSAGES = {
  not_granted: 'Para responder, Lumennk necesita tu permiso para usar Claude. Recarga la página y acepta el permiso.',
  sampling_disabled: 'Claude no está disponible para esta cuenta.',
  rate_limited: 'Llegaste al límite de uso de Claude por ahora. Espera un poco y vuelve a intentarlo.',
  session_expired: 'Tu sesión de Claude venció. Vuelve a entrar y recarga la página.',
  prompt_too_large: 'Es demasiado texto para una sola respuesta. Usa un documento más corto o empieza otra conversación.',
  refused: 'Claude no puede ayudar con esa petición. Prueba a plantearla de otra forma.',
  image_rejected: 'No se pudo leer esa imagen. Usa JPG, PNG o WebP.',
  images_unavailable: 'Aquí no se pueden leer imágenes. Sube un PDF con texto seleccionable, un Word o un archivo de texto.',
};
const explain = (e) => e instanceof Error ? e : new UserError(MESSAGES[e?.code] ?? 'La respuesta de la IA se interrumpió. Inténtalo otra vez.', e?.code);

async function call(input, opts) {
  const sample = await use('sample');
  if (!sample) throw new UserError('La IA no está disponible en esta ventana. Abre Lumennk en Claude con tu sesión iniciada.', 'no_ai');
  return sample(input, { cache: false, ...opts });
}
/** Las instrucciones viajan como primer turno: la llamada no guarda memoria. */
const turns = (system, messages) => [{ role: 'user', content: system }, ...messages];

/** Barras de LaTeX sin duplicar dentro de JSON: «\frac» se leería como un salto de página. */
export function parseJson(text) {
  const from = text.search(/[{[]/), to = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
  if (from < 0 || to < from) throw new SyntaxError('sin JSON');
  return JSON.parse(text.slice(from, to + 1).replace(/\\([\s\S])/g, (m, c, i, all) => {
    const next = all.slice(i + 2, i + 14);
    const ok = '"\\/'.includes(c) || (c === 'u' && /^[\da-fA-F]{4}/.test(next)) || ('bfrt'.includes(c) && !/^[a-zA-Z]/.test(next))
      || (c === 'n' && !/^(u|e|eq|abla|eg|ot|i|mid|parallel|exists|subseteq)(?![a-zA-Z])/.test(next));
    return ok ? m : '\\' + m;
  }));
}

export const ai = {
  /** Texto en vivo. `onText` recibe la respuesta completa hasta el momento. Si se detiene, devuelve lo escrito. */
  async stream({ system, messages, images }, onText, signal) {
    try {
      const r = await call(turns(system, messages), { signal, images, onText: ({ text }) => onText?.(text) });
      return r.truncated ? `${r.text}\n\n*La respuesta llegó al límite de longitud y quedó cortada aquí.*` : r.text;
    } catch (e) { if (e?.code === 'cancelled') return e.text ?? ''; throw explain(e); }
  },
  async json({ system, messages, format, tier, signal }) {
    const rules = `${system}\n\nResponde solo con un objeto JSON válido, sin texto antes ni después, con esta forma:\n${format}\nDentro de las cadenas, escribe cada barra invertida de LaTeX duplicada (\\\\frac, \\\\( \\\\)) y los saltos de línea como \\n.`;
    let r;
    try { r = await call(turns(rules, messages), { signal, modelTier: tier }); } catch (e) { throw explain(e); }
    try { return parseJson(r.text); } catch { throw new UserError(r.truncated ? 'La respuesta salió demasiado larga. Pide menos preguntas.' : 'La IA respondió con un formato que no se pudo leer. Inténtalo otra vez.', 'invalid_json'); }
  },
  images: async () => { const s = await use('sample'); return (await s?.limits().catch(() => null))?.images ?? null; },
};

const CONNECT = 'La investigación necesita tu conector TinyFish para consultar las bases académicas. Actívalo en Claude (Ajustes, Conectores), permite su uso en esta página y vuelve a intentarlo.';
let first;
/** Lee varias direcciones con el conector TinyFish. La primera llamada va sola para pedir el permiso una vez. */
export async function fetchPages(urls, signal) {
  const mcp = await use('mcp');
  if (!mcp) throw Object.assign(new UserError(CONNECT, 'mcp'), { fatal: true });
  const run = async () => {
    try {
      const r = await mcp.callTool('TinyFish', 'fetch_content', { urls, format: 'markdown', ttl: 604800, per_url_timeout_ms: 30000 }, { signal });
      const p = typeof r.payload === 'string' ? JSON.parse(r.payload) : r.payload ?? JSON.parse(r.content.find((c) => c.type === 'text').text);
      return p.results ?? [];
    } catch (e) {
      if (['server_not_connected', 'needs_reauth', 'not_granted', 'approval_required', 'blocked_by_policy', 'not_in_manifest', 'selection_required'].includes(e?.code)) throw Object.assign(new UserError(CONNECT, e.code), { fatal: true });
      if (e?.code === 'response_too_large' && urls.length > 1) return (await Promise.all(urls.map((u) => fetchPages([u], signal).catch(() => [])))).flat();
      throw e;
    }
  };
  if (first) { await first.catch(() => {}); return run(); }
  first = run();
  try { return await first; } catch (e) { first = null; throw e; }
}
