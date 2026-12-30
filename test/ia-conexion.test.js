// Comprueba la integración con el SDK oficial contra un servidor local que habla el mismo protocolo.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { z } from 'zod';

const sse = (res, text, stop = 'end_turn') => {
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  const ev = (type, d) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...d })}\n\n`);
  ev('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: 'x', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } });
  ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
  for (const t of text.match(/[\s\S]{1,5}/g) ?? []) ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: t } });
  ev('content_block_stop', { index: 0 });
  ev('message_delta', { delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 9 } });
  ev('message_stop', {}); res.end();
};

test('cliente de IA: texto en vivo, JSON validado, rechazos y clave inválida', async (t) => {
  const replies = [], bodies = [];
  const srv = http.createServer(async (req, res) => {
    let b = ''; for await (const c of req) b += c; bodies.push({ url: req.url, headers: req.headers, body: b && JSON.parse(b) });
    if (req.headers.authorization !== 'Bearer clave-buena') { res.writeHead(401, { 'content-type': 'application/json' }); return res.end('{"type":"error","error":{"type":"authentication_error","message":"no"}}'); }
    sse(res, ...replies.shift());
  }).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  const old = process.env.ANTHROPIC_BASE_URL; process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${srv.address().port}`;
  t.after(() => { srv.close(); if (old) process.env.ANTHROPIC_BASE_URL = old; else delete process.env.ANTHROPIC_BASE_URL; });
  const { createAI } = await import('../server/ai.js');
  const { explain } = await import('../server/errors.js');
  let key = 'clave-buena'; const ai = createAI({ model: 'm', apiKey: () => key });
  const req = { system: 's', messages: [{ role: 'user', content: 'hola' }] };

  let live = ''; replies.push(['Hola, estudiante']);
  assert.equal(await ai.stream(req, (x) => { live += x; }), 'Hola, estudiante'); assert.equal(live, 'Hola, estudiante');
  assert.equal(bodies[0].body.stream, true); assert.equal(bodies[0].body.fallbacks, 'default'); assert.match(bodies[0].headers['anthropic-beta'], /server-side-fallback/);

  const S = z.object({ n: z.number() });
  replies.push(['{"n":"x"}'], ['{"n":4}']); assert.deepEqual(await ai.json(req, S), { n: 4 });
  assert.equal(bodies.at(-1).body.output_config.format.type, 'json_schema');
  replies.push(['{"n":', 'max_tokens'], ['', 'schema_enforcement_failed']); await assert.rejects(ai.json(req, S), /incompleto/);
  replies.push(['', 'refusal']); await assert.rejects(ai.stream(req, () => {}), /no puede ayudar/);
  key = 'mala'; await assert.rejects(ai.stream(req, () => {}), (e) => explain(e).code === 'api_key');
  key = null; await assert.rejects(ai.stream(req, () => {}), (e) => e.status === 409);
});
