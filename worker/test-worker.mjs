// Testes locais com mock — nenhuma chamada real, nenhuma chave real.
import assert from 'node:assert';
import { handleChat } from './worker.js';

const ORIGIN = 'https://rayssarios14-byte.github.io';
const req = (body, headers = {}) => new Request('https://jarvis-cerebro.exemplo.workers.dev/chat', {
  method: 'POST', headers: { Origin: ORIGIN, 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(body),
});
const env = { GEMINI_API_KEY: 'chave-falsa-de-teste' };
const mockOk = async (url, opts) => {
  assert.ok(url.includes('generativelanguage.googleapis.com'));
  assert.strictEqual(opts.headers['x-goog-api-key'], 'chave-falsa-de-teste');
  const sent = JSON.parse(opts.body);
  assert.ok(sent.systemInstruction.parts[0].text.includes('português'));
  assert.strictEqual(sent.contents.at(-1).parts[0].text, 'Oi, Jarvis');
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Olá! Como posso ajudar?' }] } }] }), { status: 200 });
};

// caminho feliz
let r = await handleChat(req({ message: 'Oi, Jarvis', history: [{ role: 'user', text: 'antes' }] }), env, mockOk);
assert.strictEqual(r.status, 200);
assert.strictEqual((await r.json()).reply, 'Olá! Como posso ajudar?');
assert.strictEqual(r.headers.get('Access-Control-Allow-Origin'), ORIGIN);

// origem errada bloqueada
r = await handleChat(req({ message: 'oi' }, { Origin: 'https://site-qualquer.example' }), env, mockOk);
assert.strictEqual(r.status, 403);

// sem secret = erro claro, sem chamar a IA
r = await handleChat(req({ message: 'oi' }), {}, mockOk);
assert.strictEqual(r.status, 503);
assert.ok((await r.json()).error.includes('GEMINI_API_KEY'));

// mensagem vazia
r = await handleChat(req({ message: '  ' }), env, mockOk);
assert.strictEqual(r.status, 400);

// IA fora / erro do provedor vira mensagem clara
r = await handleChat(req({ message: 'oi' }), env, async () => { throw new Error('rede'); });
assert.strictEqual(r.status, 502);
r = await handleChat(req({ message: 'oi' }), env, async () => new Response('{}', { status: 429 }));
assert.strictEqual(r.status, 502);
assert.ok((await r.json()).error.includes('Limite gratuito'));

// preflight CORS
r = await handleChat(new Request('https://x.workers.dev/chat', { method: 'OPTIONS', headers: { Origin: ORIGIN } }), env, mockOk);
assert.strictEqual(r.status, 204);

console.log('worker tests OK (mock, sem chave real)');

// memória vai no systemInstruction; pesquisa usa grounding e devolve fontes
const mockSearch = async (url, opts) => {
  const sent = JSON.parse(opts.body);
  assert.ok(sent.systemInstruction.parts[0].text.includes('moro em Rio Largo'));
  assert.deepStrictEqual(sent.tools, [{ google_search: {} }]);
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Com fonte.' }] },
    groundingMetadata: { groundingChunks: [{ web: { uri: 'https://exemplo.com/a', title: 'Exemplo' } }] } }] }), { status: 200 });
};
r = await handleChat(req({ message: 'pesquise dólar', memory: ['moro em Rio Largo'], search: true }), env, mockSearch);
assert.strictEqual(r.status, 200);
const sj = await r.json();
assert.strictEqual(sj.searched, true);
assert.strictEqual(sj.sources[0].url, 'https://exemplo.com/a');
// grounding falhando cai para chamada sem ferramenta
let calls = 0;
const mockFallback = async (url, opts) => { calls++;
  if (calls === 1) return new Response('{}', { status: 400 });
  assert.strictEqual(JSON.parse(opts.body).tools, undefined);
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Sem fonte.' }] } }] }), { status: 200 }); };
r = await handleChat(req({ message: 'pesquise x', search: true }), env, mockFallback);
assert.strictEqual(r.status, 200);
assert.strictEqual((await r.json()).searched, false);
console.log('worker search/memory tests OK');
