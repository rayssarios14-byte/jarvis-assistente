# J.A.R.V.I.S. — assistente de voz
App leve (HTML/CSS/JS, sem build, sem chave de IA embutida).
## Rodar local
`python3 -m http.server 8000` e abrir http://localhost:8000 (microfone exige HTTPS ou localhost).
## Publicar grátis
GitHub Pages: Settings → Pages → Branch `main` / root. Ou importar o repo na Vercel (grátis).
## O que funciona
Esfera de partículas reagindo à voz, ativação por "Jarvis", Web Speech API pt-BR + fallback texto,
memória em localStorage ("lembre que…", "o que você lembra?", "esqueça tudo"),
hora/data, calculadora simples, timers por voz.
## Ligar uma IA (opcional)
Em `jarvis.js`, a função `onAsk(pergunta)` é plugável: troque o retorno por uma chamada
ao SEU backend (nunca coloque chave de API no front-end).

## Etapas 0–2 (25/12/2026)
Auditoria em AUDITORIA.md. PWA (manifest, ícone, service worker, offline básico). Indicadores mic/rede/erro, permissão negada tratada, lembretes locais persistentes com hora marcada ("lembre-me de X amanhã às 9h", "meus lembretes", "cancela lembretes") e briefing do dia local, sem IA. Lembrete dispara com app aberto; notificação só com permissão. Testes: `node tests.js`.

## Cérebro IA (Etapa 3, preparado, sem custo)
Backend Cloudflare Worker em `worker/` (POST /chat, CORS só do GitHub Pages,
rate limit, Gemini com secret `GEMINI_API_KEY` só no painel). Frontend lê
`config.js`: `brainUrl` vazia = modo local; preenchida = conversa com IA e
fallback local se o backend cair. Passo a passo do usuário em `worker/README.md`.
Testes com mock: `node worker/test-worker.mjs`.
