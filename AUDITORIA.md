# Etapa 0 — Auditoria e inventário (25/12/2026)
Repo: rayssarios14-byte/jarvis-assistente, branch main, Pages ativo.
Baseline: commit 23ebd6d (index.html, style.css, jarvis.js, README.md).
## Funciona (código presente; voz real depende do aparelho)
Esfera canvas reagindo a estado; ativação "Jarvis" + janela 12s; "Jarvis, pare";
voz pt-BR do navegador; fallback texto; hora/data; calculadora; piada;
timers com contagem/bipes; memória localStorage; onAsk plugável sem IA.
## Parcial / não verificado
Microfone/TTS reais no celular do usuário; interrupção durante fala (iOS);
pesquisa web, lembretes e briefing (não existiam); PWA (não existia).
## Riscos
Sem backend: sem cérebro IA, sem chave no front (correto). Timers só com página aberta.
Rollback: voltar ao commit baseline no GitHub.

## Atualização 25/12/2026 — etapas restantes
Implementado: memória estruturada completa, pesquisa grounding com fontes (Worker),
ferramentas com confirmação, briefing/agenda, HUD, voz selecionável, CSP, testes ampliados.
Cérebro ao vivo testado antes desta rodada (modelo gemini-3.5-flash-lite via GEMINI_MODEL).
Não verificado: microfone/TTS no aparelho; grounding real depende de republicar o Worker.
