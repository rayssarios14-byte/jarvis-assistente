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

// memória vai no systemInstruction; pesquisa Bing News RSS injeta contexto e devolve fontes
const RSS = `<?xml version="1.0"?><rss><channel>
<item><title>Dólar &amp; mercado hoje</title><link>http://www.bing.com/news/apiclick.aspx?ref=FexRss&amp;url=https%3a%2f%2fexemplo.com%2fa</link><description>Cotação &lt;b&gt;atual&lt;/b&gt; do dólar.</description></item>
<item><title><![CDATA[Segunda notícia]]></title><link>https://exemplo.com/b</link><description>Resumo dois.</description></item>
</channel></rss>`;
const mockSearch = async (url, opts) => {
  if (url.includes('bing.com/news/search')) {
    assert.ok(url.includes('format=rss'));
    assert.ok(decodeURIComponent(url).includes('pesquise dólar'));
    return new Response(RSS, { status: 200, headers: { 'Content-Type': 'application/rss+xml' } });
  }
  assert.ok(url.includes('generativelanguage.googleapis.com'));
  const sent = JSON.parse(opts.body);
  assert.ok(sent.systemInstruction.parts[0].text.includes('moro em Rio Largo'));
  assert.ok(sent.systemInstruction.parts[0].text.includes('[1] Dólar & mercado hoje'));
  assert.ok(sent.systemInstruction.parts[0].text.includes('cite as fontes'));
  assert.strictEqual(sent.tools, undefined);
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Com fonte [1].' }] } }] }), { status: 200 });
};
r = await handleChat(req({ message: 'pesquise dólar', memory: ['moro em Rio Largo'], search: true }), env, mockSearch);
assert.strictEqual(r.status, 200);
const sj = await r.json();
assert.strictEqual(sj.searched, true);
assert.strictEqual(sj.sources.length, 2);
assert.strictEqual(sj.sources[0].url, 'https://exemplo.com/a'); // URL real extraída do apiclick
assert.strictEqual(sj.sources[0].title, 'Dólar & mercado hoje');
// Bing falhando/sem itens: fallback honesto, sem fontes, searched:false
const mockFallback = async (url, opts) => {
  if (url.includes('bing.com')) return new Response('<rss><channel></channel></rss>', { status: 200 });
  const sent = JSON.parse(opts.body);
  assert.ok(sent.systemInstruction.parts[0].text.includes('nenhuma fonte atual'));
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Sem fonte atual.' }] } }] }), { status: 200 });
};
r = await handleChat(req({ message: 'pesquise x', search: true }), env, mockFallback);
assert.strictEqual(r.status, 200);
const fj = await r.json();
assert.strictEqual(fj.searched, false);
assert.deepStrictEqual(fj.sources, []);
// Bing fora do ar também não quebra a conversa
r = await handleChat(req({ message: 'pesquise y', search: true }), env, async (url) => {
  if (url.includes('bing.com')) throw new Error('rede');
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Ok.' }] } }] }), { status: 200 });
});
assert.strictEqual(r.status, 200);
assert.strictEqual((await r.json()).searched, false);
// sem search: Bing nem é chamado
r = await handleChat(req({ message: 'Oi, Jarvis' }), env, async (url, opts) => {
  assert.ok(!url.includes('bing.com'));
  return mockOk(url, opts);
});
assert.strictEqual((await r.json()).searched, false);
console.log('worker search/memory tests OK (Bing News RSS)');

// visão: imagem válida vai como inlineData; inválida/grande é recusada sem chamar IA
r = await handleChat(req({ message: 'O que você vê?', image: { mimeType: 'image/jpeg', data: 'aGVsbG8=' } }), env, async (url, opts) => {
  const sent = JSON.parse(opts.body);
  const parts = sent.contents[sent.contents.length - 1].parts;
  assert.ok(parts.some(x => x.inlineData && x.inlineData.mimeType === 'image/jpeg' && x.inlineData.data === 'aGVsbG8='));
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Vejo uma foto.' }] } }] }), { status: 200 });
});
assert.strictEqual(r.status, 200); assert.strictEqual((await r.json()).reply, 'Vejo uma foto.');
// só imagem, sem texto: usa pedido padrão de descrição
r = await handleChat(req({ image: { mimeType: 'image/png', data: 'aGVsbG8=' } }), env, async (url, opts) => {
  const sent = JSON.parse(opts.body);
  assert.ok(sent.contents.at(-1).parts[0].text.includes('Descreva'));
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Foto descrita.' }] } }] }), { status: 200 });
});
assert.strictEqual(r.status, 200);
for (const bad of [{ mimeType: 'image/gif', data: 'aGVsbG8=' },
                   { mimeType: 'image/jpeg', data: 'A'.repeat(1500000) },
                   { mimeType: 'image/jpeg', data: '!!!' }]) {
  r = await handleChat(req({ message: 'oi', image: bad }), env, async () => { throw new Error('não devia chamar IA'); });
  assert.strictEqual(r.status, 400);
}
console.log('worker vision tests OK');
