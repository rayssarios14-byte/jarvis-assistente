// Cérebro do Jarvis — Cloudflare Worker (plano gratuito).
// Chave SÓ no secret GEMINI_API_KEY. Modelo via GEMINI_MODEL (painel).
// Pesquisa: Bing News RSS gratuito (grounding Gemini falhou ao vivo);
// sem itens, responde sem fontes e searched:false (fallback honesto).
// Visão: aceita image {mimeType,data base64} (jpeg/png/webp, ~1MB), não guarda a foto.
const ALLOWED_ORIGIN = 'https://rayssarios14-byte.github.io';
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const MAX_MESSAGE = 2000, MAX_HISTORY = 10, MAX_HISTORY_CHARS = 6000;
const RATE_MAX = 20, RATE_WINDOW_MS = 60_000;
const MAX_IMAGE_CHARS = 1_400_000; // ~1 MB em base64
const IMAGE_TYPES = ['image/jpeg','image/png','image/webp'];
function cleanImage(img){ if(!img||typeof img.data!=='string'||!img.data)return null;
  if(!IMAGE_TYPES.includes(img.mimeType))return {error:'Formato de imagem não suportado. Use JPEG, PNG ou WebP.'};
  if(img.data.length>MAX_IMAGE_CHARS)return {error:'Imagem grande demais (máx. ~1 MB). Aproxime ou reduza a foto.'};
  if(!/^[A-Za-z0-9+/=]+$/.test(img.data))return {error:'Imagem inválida.'};
  return {mimeType:img.mimeType,data:img.data}; }
const hits = new Map();
const PERSONALITY = `Você é o J.A.R.V.I.S., assistente pessoal em português brasileiro.
Responda curto e claro, porque será falado em voz alta: no máximo 3 frases, salvo se pedirem detalhe.
Use a memória do usuário quando relevante, sem repetir tudo. Se houver fontes de pesquisa, baseie-se nelas e não invente.
Nunca peça senhas ou chaves. Não afirme ter executado ações que não executou.`;
function cors(origin){return origin===ALLOWED_ORIGIN?{'Access-Control-Allow-Origin':ALLOWED_ORIGIN,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin'}:{}}
function json(body,status,origin){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json; charset=utf-8',...cors(origin)}})}
function rateLimited(ip){const now=Date.now();const arr=(hits.get(ip)||[]).filter(t=>now-t<RATE_WINDOW_MS);arr.push(now);hits.set(ip,arr);return arr.length>RATE_MAX}
function cleanHistory(h){if(!Array.isArray(h))return[];let total=0;const out=[];
  for(const item of h.slice(-MAX_HISTORY)){if(!item||typeof item.text!=='string')continue;
    const text=item.text.slice(0,1000);total+=text.length;if(total>MAX_HISTORY_CHARS)break;
    out.push({role:item.role==='model'?'model':'user',parts:[{text}]});}return out;}
function cleanMemory(m){if(!Array.isArray(m))return[];
  return m.filter(x=>typeof x==='string').map(x=>x.slice(0,300)).slice(-20);}

function decodeXml(t){return String(t||'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1')
  .replace(/<[^>]+>/g,' ').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)))
  .replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>')
  .replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();}
function tag(item,name){const m=item.match(new RegExp('<'+name+'[^>]*>([\\s\\S]*?)</'+name+'>','i'));return m?decodeXml(m[1]):'';}
function realUrl(link){try{const u=new URL(link);const dest=u.searchParams.get('url');
  if(dest&&/^https?:\/\//i.test(dest))return dest;}catch{} return link;}
export function parseBingRss(xml){const out=[];const seen=new Set();
  for(const m of String(xml||'').matchAll(/<item[\s>][\s\S]*?<\/item>/gi)){
    const title=tag(m[0],'title'),url=realUrl(tag(m[0],'link')),description=tag(m[0],'description').slice(0,500);
    if(!title||!/^https?:\/\//i.test(url)||seen.has(url))continue;seen.add(url);
    out.push({title:title.slice(0,200),url,description});if(out.length>=5)break;}
  return out;}
async function searchBing(query,fetchImpl){
  const url='https://www.bing.com/news/search?q='+encodeURIComponent(query)+'&format=rss&mkt=pt-BR';
  const opts={headers:{'User-Agent':'Mozilla/5.0 (compatible; Jarvis/1.0)','Accept':'application/rss+xml, text/xml'}};
  try{opts.signal=AbortSignal.timeout(8000);}catch{}
  const resp=await fetchImpl(url,opts);if(!resp.ok)throw new Error('bing '+resp.status);
  return parseBingRss(await resp.text());}
export async function handleChat(request, env, fetchImpl = fetch) {
  const origin = request.headers.get('Origin') || '';
  if (origin !== ALLOWED_ORIGIN) return json({error:'Origem não autorizada.'},403,origin);
  if (request.method === 'OPTIONS') return new Response(null,{status:204,headers:cors(origin)});
  const url = new URL(request.url);
  if (url.pathname !== '/chat') return json({error:'Rota não encontrada. Use POST /chat.'},404,origin);
  if (request.method !== 'POST') return json({error:'Use POST.'},405,origin);
  if (!env || !env.GEMINI_API_KEY) return json({error:'Cérebro ainda não configurado: falta o secret GEMINI_API_KEY no painel Cloudflare.'},503,origin);
  const ip = request.headers.get('CF-Connecting-IP') || 'desconhecido';
  if (rateLimited(ip)) return json({error:'Muitas perguntas em pouco tempo. Aguarde um minuto.'},429,origin);
  let body; try{body=await request.json()}catch{return json({error:'JSON inválido.'},400,origin)}
  const image = cleanImage(body?.image);
  if(image && image.error) return json({error:image.error},400,origin);
  const message = typeof body?.message==='string'?body.message.trim():(image?'Descreva o que você vê nesta imagem, em português, de forma curta e útil.':'');
  if(!message) return json({error:'Envie { "message": "sua pergunta" }.'},400,origin);
  if(message.length>MAX_MESSAGE) return json({error:'Mensagem muito longa (máx. 2000 caracteres).'},413,origin);
  const model=(env.GEMINI_MODEL||DEFAULT_MODEL).replace(/[^a-zA-Z0-9._-]/g,'');
  const memory=cleanMemory(body.memory);
  const wantSearch = body.search===true;
  let found=[];
  if(wantSearch){try{found=await searchBing(message,fetchImpl);}catch{found=[];}}
  let system=PERSONALITY+(memory.length?'\nMemória do usuário:\n- '+memory.join('\n- '):'');
  if(found.length) system+='\n\nFontes de pesquisa atuais (Bing News). Baseie a resposta nelas, cite as fontes usadas no formato [1], [2] etc. e não invente fatos fora delas:\n'
    +found.map((f,i)=>`[${i+1}] ${f.title} — ${f.description} (${f.url})`).join('\n');
  else if(wantSearch) system+='\n\nA pesquisa foi tentada, mas nenhuma fonte atual foi encontrada. Avise isso com honestidade e não invente dados atuais.';
  const userParts=[{text:message}];
  if(image) userParts.push({inlineData:{mimeType:image.mimeType,data:image.data}});
  const contents=[...cleanHistory(body.history),{role:'user',parts:userParts}];
  async function call(){
    const payload={systemInstruction:{parts:[{text:system}]},contents,
      generationConfig:{temperature:0.7,maxOutputTokens:600}};
    return fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':env.GEMINI_API_KEY},
       body:JSON.stringify(payload)});}
  let resp; try{resp=await call()}catch{return json({error:'Não consegui falar com a IA agora. Tente de novo.'},502,origin)}
  if(!resp.ok){const hint=resp.status===429?'Limite gratuito da IA atingido por agora. Tente mais tarde.'
    :(resp.status===400||resp.status===403||resp.status===404)?'Chave ou modelo inválido — confira o secret GEMINI_API_KEY e GEMINI_MODEL.'
    :'A IA retornou erro. Tente de novo.'; return json({error:hint},502,origin);}
  const data=await resp.json().catch(()=>null);
  const cand=data?.candidates?.[0];
  const reply=cand?.content?.parts?.map(p=>p.text||'').join('').trim();
  if(!reply) return json({error:'A IA não retornou texto. Reformule a pergunta.'},502,origin);
  const sources=found.map(f=>({title:f.title.slice(0,120),url:f.url}));
  return json({reply,sources,searched:found.length>0},200,origin);
}
export default { fetch:(request,env)=>handleChat(request,env) };
