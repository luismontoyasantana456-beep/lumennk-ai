import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { UserError } from './errors.js';

const REFUSED = 'La IA no puede ayudar con esa petición. Prueba a plantearla de otra forma.';

export function createAI(config) {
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
    system,
    messages,
    thinking: { type: 'adaptive' },
    output_config: { effort, ...(format && { format }) },
    cache_control: { type: 'ephemeral' },
    // Si el modelo declina por un falso positivo, la API reintenta con el modelo alterno.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
  });

  return {
    async checkKey(apiKey) {
      await new Anthropic({ apiKey, authToken: null }).models.retrieve(config.model);
    },

    /** Respuesta en vivo. Devuelve el texto completo; si se cancela, lo generado hasta ese punto. */
    async stream(req, onText, signal) {
      const stream = client().beta.messages.stream(params(req), { signal });
      let text = '';
      try {
        for await (const ev of stream) {
          if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') { text += ev.delta.text; onText(ev.delta.text); }
        }
      } catch (err) {
        if (signal?.aborted) return text;
        throw err;
      }
      if (signal?.aborted) return text;
      const { stop_reason: stop } = await stream.finalMessage();
      if (stop === 'refusal') throw new UserError(REFUSED, 422);
      if (stop === 'max_tokens') { const note = '\n\n_La respuesta llegó al límite de longitud. Escribe «continúa» para seguir._'; text += note; onText(note); }
      return text;
    },

    /** Respuesta con estructura validada contra un esquema Zod. */
    async json(req, schema) {
      for (let attempt = 0; ; attempt++) {
        const msg = await client().beta.messages.stream(params({ ...req, format: betaZodOutputFormat(schema) })).finalMessage()
          .catch((err) => { if (err instanceof Anthropic.APIError || err instanceof UserError) throw err; return null; });
        if (msg?.stop_reason === 'refusal') throw new UserError(REFUSED, 422);
        if (msg?.stop_reason === 'end_turn') {
          const raw = msg.content.filter((b) => b.type === 'text').at(-1)?.text;
          try { return schema.parse(JSON.parse(raw)); } catch { /* se reintenta una vez */ }
        }
        if (attempt >= 1) throw new UserError('La IA devolvió un resultado incompleto. Inténtalo otra vez.', 502);
      }
    },
  };
}
