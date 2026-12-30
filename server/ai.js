import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { UserError } from './errors.js';

const REFUSED = 'La IA no puede ayudar con esa petición. Prueba a plantearla de otra forma.';

// Dólares por millón de tokens [entrada, salida, lectura de caché]. Sirve para estimar el gasto que ve quien administra.
const PRICES = { 'claude-opus-5': [4, 20, 0.2], 'claude-sonnet-5': [2, 10, 0.1], 'claude-haiku-5-5': [0.1, 0.5, 0.01] };
export function costOf(model, u) {
  const [i, o, c] = Object.entries(PRICES).find(([k]) => model.startsWith(k))?.[1] ?? PRICES['claude-opus-5'];
  const input = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
  const k = model.startsWith('claude-haiku-5-5') && input > 100_000 ? 5 : 1; // Haiku cobra más en mensajes largos
  return k * ((u.input_tokens ?? 0) * i + (u.cache_creation_input_tokens ?? 0) * i * 1.25 + (u.cache_read_input_tokens ?? 0) * c + (u.output_tokens ?? 0) * o) / 1e6;
}

export function createAI(config, { onUsage } = {}) {
  let cached = { key: null, client: null };
  const client = () => {
    const key = config.apiKey();
    if (!key) throw new UserError('Falta conectar la IA. Agrega tu clave en Ajustes.', 409, 'api_key');
    if (cached.key !== key) cached = { key, client: new Anthropic({ apiKey: key, authToken: null }) };
    return cached.client;
  };
  const params = ({ system, messages, effort = 'medium', maxTokens = 32000, format }) => ({
    model: config.model,
    max_tokens: maxTokens,
    system: config.extraSystem ? `${system}\n\n${config.extraSystem}` : system,
    messages,
    thinking: { type: 'adaptive' },
    output_config: { effort, ...(format && { format }) },
    cache_control: { type: 'ephemeral' },
    // Si el modelo declina por un falso positivo, la API reintenta con el modelo alterno.
    ...(!config.model.startsWith('claude-haiku') && { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }),
  });

  /** Suma el consumo de una respuesta aunque se interrumpa a la mitad. */
  const meter = (uid) => {
    if (!onUsage || uid == null) return { see() {}, end() {} };
    let u = {}, chars = 0, done = false;
    return {
      see(ev) {
        if (ev.type === 'message_start') u = { ...ev.message.usage };
        if (ev.type === 'message_delta') { u = { ...u, ...Object.fromEntries(Object.entries(ev.usage).filter(([, v]) => v != null)) }; done = true; }
        if (ev.type === 'content_block_delta') chars += (ev.delta.text ?? '').length;
      },
      end() { if (u.input_tokens == null) return; onUsage(uid, costOf(config.model, done ? u : { ...u, output_tokens: Math.max(u.output_tokens ?? 0, Math.ceil(chars / 3)) })); },
    };
  };

  const build = (uid) => ({
    for: (id) => build(id),
    async checkKey(apiKey) {
      await new Anthropic({ apiKey, authToken: null }).models.retrieve(config.model);
    },

    /** Respuesta en vivo. Devuelve el texto completo; si se cancela, lo generado hasta ese punto. */
    async stream(req, onText, signal) {
      const stream = client().beta.messages.stream(params(req), { signal });
      let text = ''; const m = meter(uid);
      try {
        for await (const ev of stream) {
          m.see(ev);
          if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') { text += ev.delta.text; onText(ev.delta.text); }
        }
      } catch (err) {
        if (signal?.aborted) return text;
        throw err;
      } finally { m.end(); }
      if (signal?.aborted) return text;
      const { stop_reason: stop } = await stream.finalMessage();
      if (stop === 'refusal') throw new UserError(REFUSED, 422);
      if (stop === 'max_tokens') { const note = '\n\n_La respuesta llegó al límite de longitud. Escribe «continúa» para seguir._'; text += note; onText(note); }
      return text;
    },

    /** Respuesta con estructura validada contra un esquema Zod. */
    async json(req, schema) {
      for (let attempt = 0; ; attempt++) {
        const m = meter(uid), stream = client().beta.messages.stream(params({ ...req, format: betaZodOutputFormat(schema) }));
        stream.on('streamEvent', (ev) => m.see(ev));
        const msg = await stream.finalMessage().finally(() => m.end())
          .catch((err) => { if (err instanceof Anthropic.APIError || err instanceof UserError) throw err; return null; });
        if (msg?.stop_reason === 'refusal') throw new UserError(REFUSED, 422);
        if (msg?.stop_reason === 'end_turn') {
          const raw = msg.content.filter((b) => b.type === 'text').at(-1)?.text;
          try { return schema.parse(JSON.parse(raw)); } catch { /* se reintenta una vez */ }
        }
        if (attempt >= 1) throw new UserError('La IA devolvió un resultado incompleto. Inténtalo otra vez.', 502);
      }
    },
  });
  return build(null);
}
