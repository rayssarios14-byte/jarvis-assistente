// Cérebro do Jarvis — Cloudflare Worker (plano gratuito).
// A chave do Gemini fica SÓ no secret GEMINI_API_KEY do painel Cloudflare.
// Nunca coloque a chave neste arquivo, no Git ou no chat.
const ALLOWED_ORIGIN = 'https://rayssarios14-byte.github.io';
const DEFAULT_MODEL = 'gemini-2.5-flash-lite';
const MAX_MESSAGE = 2000, MAX_HISTORY = 10, MAX_HISTORY_CHARS = 6000;
const RATE_MAX = 20, RATE_WINDOW_MS = 60_000; // por IP, em memória (reinicia com o Worker)
const hits = new Map();

const PERSONALITY = `Você é o J.A.R.V.I.S., assistente pessoal em português brasileiro.
Responda curto e claro, porque sua resposta será falada em voz alta: no máximo 3 frases,
salvo se pedirem detalhe. Seja educado, direto e útil. Não invente fatos atuais
(clima, notícias, cotações): se não souber, diga que ainda não tem essa ferramenta.
Nunca peça senhas ou chaves. Não afirme ter executado ações que não executou.`;

function cors(origin) {
  return origin === ALLOWED_ORIGIN ? {
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
  } : {};
}
function json(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors(origin) },
  });
}
function rateLimited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter(t => now - t < RATE_WINDOW_MS);
  arr.push(now); hits.set(ip, arr);
  return arr.length > RATE_MAX;
}
function cleanHistory(h) {
  if (!Array.isArray(h)) return [];
  let total = 0; const out = [];
  for (const item of h.slice(-MAX_HISTORY)) {
    if (!item || typeof item.text !== 'string') continue;
    const text = item.text.slice(0, 1000);
    total += text.length; if (total > MAX_HISTORY_CHARS) break;
    out.push({ role: item.role === 'model' ? 'model' : 'user', parts: [{ text }] });
  }
  return out;
}

export async function handleChat(request, env, fetchImpl = fetch) {
  const origin = request.headers.get('Origin') || '';
  if (origin !== ALLOWED_ORIGIN)
    return json({ error: 'Origem não autorizada.' }, 403, origin);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
  const url = new URL(request.url);
  if (url.pathname !== '/chat') return json({ error: 'Rota não encontrada. Use POST /chat.' }, 404, origin);
  if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405, origin);
  if (!env || !env.GEMINI_API_KEY)
    return json({ error: 'Cérebro ainda não configurado: falta o secret GEMINI_API_KEY no painel Cloudflare.' }, 503, origin);
  const ip = request.headers.get('CF-Connecting-IP') || 'desconhecido';
  if (rateLimited(ip)) return json({ error: 'Muitas perguntas em pouco tempo. Aguarde um minuto.' }, 429, origin);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'JSON inválido.' }, 400, origin); }
  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  if (!message) return json({ error: 'Envie { "message": "sua pergunta" }.' }, 400, origin);
  if (message.length > MAX_MESSAGE) return json({ error: 'Mensagem muito longa (máx. 2000 caracteres).' }, 413, origin);

  const model = (env.GEMINI_MODEL || DEFAULT_MODEL).replace(/[^a-zA-Z0-9._-]/g, '');
  const contents = [...cleanHistory(body.history), { role: 'user', parts: [{ text: message }] }];
  let resp;
  try {
    resp = await fetchImpl(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      { method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: PERSONALITY }] },
          contents,
          generationConfig: { temperature: 0.7, maxOutputTokens: 400 },
        }) });
  } catch { return json({ error: 'Não consegui falar com a IA agora. Tente de novo.' }, 502, origin); }

  if (!resp.ok) {
    const hint = resp.status === 400 || resp.status === 403
      ? 'Chave ou modelo inválido — confira o secret GEMINI_API_KEY e GEMINI_MODEL.'
      : resp.status === 429 ? 'Limite gratuito da IA atingido por agora. Tente mais tarde.'
      : 'A IA retornou erro. Tente de novo.';
    return json({ error: hint }, 502, origin);
  }
  const data = await resp.json().catch(() => null);
  const reply = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
  if (!reply) return json({ error: 'A IA não retornou texto. Reformule a pergunta.' }, 502, origin);
  return json({ reply }, 200, origin);
}

export default { fetch: (request, env) => handleChat(request, env) };
