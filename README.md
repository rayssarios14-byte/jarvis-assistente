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

## Plano Mestre — conclusão das etapas restantes (25/12/2026)
- Memória longa estruturada: itens com id/data, migração automática do formato antigo,
  listar ("o que você lembra"), corrigir ("corrija memória X para Y"), apagar um item
  ("esqueça X"), apagar tudo só com confirmação sim/não, exportar JSON (botão ou voz).
  Contexto da memória (até 20 itens) é enviado ao cérebro a cada pergunta.
- Pesquisa com fontes: perguntas de atualidade ("pesquise…", clima, cotação, notícias)
  ativam google_search grounding no Worker (mesma chave Gemini, sem custo novo);
  fontes aparecem como links na tela. Se o grounding falhar, responde sem fonte e avisa.
  Depende do Worker publicado ser atualizado com o worker/worker.js novo.
- Ferramentas locais com confirmação: lembretes, timers, notas ("anote…", "minhas notas"),
  lista ("adicione X na lista", "minha lista", "feito X"); apagar lista/notas/lembretes/
  memória exige confirmação.
- Agenda/briefing: briefing com lembretes de hoje ou próximo, lista aberta, notas e memória.
- Painéis HUD: relógio/data, lembretes e lista à esquerda; memória, notas, exportar,
  escolha de voz e velocidade à direita (no celular, tocar no título abre/fecha).
- Voz natural: prefere voz pt natural/neural, depois pt-BR local; seletor de voz e
  velocidade persistentes.
- Segurança: CSP restrita, referrer no-referrer, sem secrets no front, CORS/rate-limit no Worker.
- Testes: `node tests.js` e `node worker/test-worker.mjs` (mock, sem chave real).
Pendências honestas: voz/microfone reais só confirmam no celular do usuário;
chave Gemini que apareceu no chat deve ser trocada pelo usuário (nova chave no painel);
Worker novo precisa ser colado/publicado no painel Cloudflare pelo fluxo já usado.

## Evolução Homem de Ferro — todos, um por um (25/12/2026)
1. **Visual/voz filme:** esfera com 3 anéis HUD girando, núcleo brilhante, cor/pulso por estado
   (ouvindo azul, pensando roxo, falando dourado), painéis animados, saudação por horário
   ("Bom dia, senhor…") ao primeiro toque, voz pt natural (prefere masculina quando houver),
   pitch padrão 0.85 + controle de tom/velocidade, sons sutis opcionais (desligados por padrão).
2. **Controle/automações locais:** "abra o YouTube e pesquise X", WhatsApp Web, Maps
   ("como chegar em…"), Spotify, Gmail, Agenda, Google, Instagram, GitHub — sempre pedindo
   confirmação sim/não antes de abrir aba externa. "Modo foco [de N minutos]" recolhe painéis
   e cronometra; "rotina da manhã/noite"; briefing falado; atalhos personalizados salvos
   ("crie atalho trabalho para abra o Gmail", "atalho trabalho", "meus atalhos", "apague atalho X").
   Limite honesto: navegador não controla outros apps do celular, só abre links/web.
3. **Visão:** botão "📷 Ver" ou "o que você vê?" — câmera só com permissão, captura em 2s,
   reduz para máx. 1024px JPEG, envia ao cérebro e não guarda a foto; sem câmera, escolhe foto
   do aparelho. Worker aceita `image {mimeType,data}` jpeg/png/webp até ~1 MB (base64 validado).
   **Precisa republicar o Worker** (colar `worker/worker.js` no painel Cloudflare e Deploy).
4. **Agenda/e-mail:** importar `.ics` exportado do Google Agenda (painel esquerdo), compromissos
   próximos no painel e por voz ("minha agenda"); "abra a agenda"/"abra o Gmail" abrem os sites
   com confirmação. Sem chave nova e sem ler e-mail/agenda online automaticamente — limite honesto.
5. **Iniciativa:** ao abrir, sugestão proativa local (lembrete próximo, lista aberta, rotina
   conforme a hora) na tela e falada na saudação; "sugestões" repete. Nada é enviado sem você pedir.
Testes: `node tests.js` e `node worker/test-worker.mjs` (mock). Service worker `jarvis-v5`.
Pendências: republicar Worker p/ visão ao vivo; testar câmera/voz/instalação no celular;
trocar a chave Gemini que apareceu no chat (usuário, no painel).
