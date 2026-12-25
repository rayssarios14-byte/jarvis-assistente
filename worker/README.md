# Cérebro do Jarvis — passo a passo (grátis, ~10 min)

O Jarvis já funciona sem IA (comandos locais). Este passo liga o cérebro:
app (GitHub Pages) → Cloudflare Worker → Gemini. A chave fica **só** no painel
da Cloudflare como secret. **Nunca cole a chave no chat, no Git ou no app.**

## 1) Criar a chave gratuita do Gemini (Google AI Studio)
1. Abra https://aistudio.google.com/apikey e entre com sua conta Google.
2. Clique em **Create API key** e copie a chave (guarde só para o passo 3).
   Não envie a chave para ninguém, nem aqui no chat.

## 2) Criar conta gratuita na Cloudflare e o Worker
1. Abra https://dash.cloudflare.com/sign-up e crie a conta gratuita
   (não precisa cartão para o plano Workers Free).
2. No painel: **Workers & Pages → Create → Create Worker**.
3. Nome: `jarvis-cerebro` → **Deploy** (cria o exemplo).
4. Clique em **Edit code**, apague tudo e cole o conteúdo de `worker/worker.js`
   deste repositório → **Deploy**.

## 3) Colar a chave como secret (só no painel)
1. No Worker `jarvis-cerebro`: **Settings → Variables and Secrets → Add**.
2. Tipo: **Secret** · Nome: `GEMINI_API_KEY` · Valor: a chave do passo 1 → **Deploy/Save**.
3. (Opcional) Variável comum `GEMINI_MODEL` = `gemini-2.5-flash-lite` para trocar o modelo.

## 4) Ligar o app ao cérebro
1. Copie a URL do Worker (algo como `https://jarvis-cerebro.SEU-USUARIO.workers.dev`).
2. No repositório, edite `config.js` e coloque:
   `brainUrl: 'https://jarvis-cerebro.SEU-USUARIO.workers.dev/chat'`
   (ou me mande só essa URL pública — ela não é segredo — que eu edito e publico.)
3. Aguarde o GitHub Pages atualizar e teste no celular:
   “Jarvis, me conta uma curiosidade” (comandos locais continuam sem IA).

## Segurança e limites
- CORS aceita só `https://rayssarios14-byte.github.io`; outras origens recebem 403.
- Limite simples: 20 perguntas/minuto por IP (em memória do Worker).
- Histórico limitado a 10 mensagens; respostas curtas para voz.
- Se a chave vazar ou quiser trocar: gere outra no AI Studio e substitua o secret.
- Plano gratuito tem limites do Google/Cloudflare; se estourar, o Jarvis avisa
  e os comandos locais seguem funcionando. Nada é cobrado sem você ativar plano pago.
