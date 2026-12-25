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
