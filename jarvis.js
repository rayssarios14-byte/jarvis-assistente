// J.A.R.V.I.S. — recriação limpa equivalente ao pacote original
// (Jarvis.tsx + JarvisSphere.tsx + useJarvis.ts + jarvis-speech.ts),
// sem rota paga: voz do navegador pt-BR é o padrão.
// Para ligar uma IA: implemente onAsk(pergunta) chamando SEU backend.
// Nunca coloque chave de API aqui no front-end.
async function onAsk(pergunta){
  return "Ainda não estou ligado a uma IA. Posso ajudar com hora, data, contas, timers e memória. Você perguntou: " + pergunta;
}

const $=id=>document.getElementById(id);
const stateEl=$('state'),capEl=$('caption'),timersEl=$('timers');
let mode='idle', level=0, awakeUntil=0; // idle|listening|thinking|speaking

// ---------- Esfera de partículas (canvas) ----------
const cv=$('sphere'),ctx=cv.getContext('2d');let W,H,pts=[];
function resize(){W=cv.width=innerWidth;H=cv.height=innerHeight}
addEventListener('resize',resize);resize();
const N=900;
for(let i=0;i<N;i++){const t=Math.acos(2*Math.random()-1),p=Math.random()*Math.PI*2;
  pts.push({t,p,r:0.92+Math.random()*0.16});}
let rot=0,birth=0;
function draw(now){
  birth=Math.min(1,birth+0.004); // "nasce do caos" ~4s
  ctx.clearRect(0,0,W,H);
  const cx=W/2,cy=H*0.42,R=Math.min(W,H)*0.30*(1+level*0.35)*birth;
  rot+=0.0025+(mode==='speaking'?0.004:0);
  for(const q of pts){
    const chaos=(1-birth)*140;
    const x0=Math.sin(q.t)*Math.cos(q.p+rot),y0=Math.cos(q.t),z0=Math.sin(q.t)*Math.sin(q.p+rot);
    const x=cx+x0*R*q.r+(Math.random()-0.5)*chaos;
    const y=cy+y0*R*q.r+(Math.random()-0.5)*chaos;
    const s=(z0+1.6)/2.6, a=0.25+s*0.75;
    ctx.fillStyle=mode==='listening'?`rgba(127,212,255,${a})`:mode==='speaking'?`rgba(255,217,127,${a})`:`rgba(90,180,255,${a})`;
    ctx.beginPath();ctx.arc(x,y,1.1+s*1.6+level*2,0,7);ctx.fill();
  }
  level*=0.92;
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);

// ---------- Voz: falar (pt-BR, voz local preferida) ----------
function speak(text){
  capEl.textContent=text; mode='speaking'; stateEl.textContent='Falando… diga “Jarvis, pare” para interromper';
  const u=new SpeechSynthesisUtterance(text); u.lang='pt-BR'; u.rate=1.02;
  const v=speechSynthesis.getVoices().filter(v=>v.lang&&v.lang.startsWith('pt'));
  if(v.length)u.voice=v.find(v=>v.localService)||v[0];
  u.onboundary=()=>level=0.7;
  u.onend=()=>{mode='idle';stateEl.textContent='Diga “Jarvis” ou toque no microfone';};
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}

// ---------- Memória local ----------
const MEM='jarvis-memoria';
const getMem=()=>JSON.parse(localStorage.getItem(MEM)||'[]');
const setMem=m=>localStorage.setItem(MEM,JSON.stringify(m));

// ---------- Timers ----------
let timers=[];
function addTimer(seg,label){
  const end=Date.now()+seg*1000; timers.push({end,label});
  speak(`Timer de ${label} iniciado.`);
}
setInterval(()=>{
  const now=Date.now(); timers=timers.filter(t=>{
    if(now>=t.end){beep();speak(`Tempo esgotado: ${t.label}.`);return false} return true});
  timersEl.textContent=timers.map(t=>{const s=Math.ceil((t.end-now)/1000);
    return '⏱ '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}).join('  ');
},250);
function beep(){try{const a=new(window.AudioContext||window.webkitAudioContext)();
  [0,0.35,0.7].forEach(d=>{const o=a.createOscillator(),g=a.createGain();
  o.frequency.value=880;o.connect(g);g.connect(a.destination);
  g.gain.setValueAtTime(0.2,a.currentTime+d);o.start(a.currentTime+d);o.stop(a.currentTime+d+0.25)})}catch(e){}}

// ---------- Comandos locais + onAsk ----------
async function handle(raw){
  let text=raw.trim().toLowerCase().replace(/[?.!]+$/,'');
  capEl.textContent='“'+raw+'”';
  if(/^(jarvis[ ,]*)?(pare|para|cala a boca|silêncio)$/.test(text)){speechSynthesis.cancel();mode='idle';stateEl.textContent='Parado.';return}
  text=text.replace(/^jarvis[ ,]*/,'');
  const now=new Date();
  if(/que horas|hora(s)? (são|agora)/.test(text))return speak('Agora são '+now.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+'.');
  if(/que dia|data de hoje|dia é hoje/.test(text))return speak('Hoje é '+now.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric'})+'.');
  let m=text.match(/timer de (\d+)\s*(segundo|minuto|hora)/)||text.match(/cronômetro de (\d+)\s*(segundo|minuto|hora)/);
  if(m){const n=+m[1],mult=m[2].startsWith('hora')?3600:m[2].startsWith('minuto')?60:1;
    return addTimer(n*mult,n+' '+m[2]+(n>1?'s':''));}
  m=text.match(/lembre que (.+)/)||text.match(/guarda que (.+)/);
  if(m){const mem=getMem();mem.push(m[1]);setMem(mem);return speak('Guardado na memória.');}
  if(/o que você lembra|o que sabe de mim/.test(text)){const mem=getMem();
    return speak(mem.length?'Eu lembro que: '+mem.join('; ')+'.':'Ainda não guardei nada sobre você. Diga: lembre que…');}
  if(/esqueça tudo|apaga a memória/.test(text)){setMem([]);return speak('Memória apagada.');}
  m=text.match(/quanto é ([\d\s+\-*/x×().,%]+)/)||text.match(/calcula ([\d\s+\-*/x×().,%]+)/);
  if(m){try{let expr=m[1].replace(/,/g,'.').replace(/[x×]/g,'*')
      .replace(/(\d+(?:\.\d+)?)\s*%\s*de\s*(\d+(?:\.\d+)?)/g,'($1/100*$2)');
    if(!/^[\d\s+\-*/().]+$/.test(expr))throw 0;
    const r=Function('"use strict";return('+expr+')')();
    return speak('Dá '+String(Math.round(r*100)/100).replace('.',',')+'.');}
    catch(e){return speak('Não consegui fazer essa conta.');}}
  if(/piada/.test(text))return speak('Por que o computador foi ao médico? Porque estava com vírus.');
  mode='thinking';stateEl.textContent='Pensando…';
  speak(await onAsk(raw));
}

// ---------- Ouvir: ativação "Jarvis", janela 12s ----------
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let rec=null,listening=false;
function listen(){
  if(!SR){stateEl.textContent='Este navegador não ouve voz — use Digitar.';$('form').hidden=false;return}
  if(listening)return;
  rec=new SR();rec.lang='pt-BR';rec.interimResults=false;rec.continuous=false;
  rec.onstart=()=>{listening=true;mode='listening';stateEl.textContent='Ouvindo…';level=0.5};
  rec.onresult=e=>{
    const said=e.results[0][0].transcript.trim();
    const awake=Date.now()<awakeUntil||/^jarvis\b/i.test(said);
    if(!awake){stateEl.textContent='Diga “Jarvis” para ativar.';return}
    awakeUntil=Date.now()+12000; // janela de conversa 12s
    handle(said);
  };
  rec.onend=()=>{listening=false;if(mode==='listening')mode='idle'};
  rec.onerror=()=>{listening=false;stateEl.textContent='Microfone indisponível — verifique a permissão.'};
  try{rec.start()}catch(e){}
}
$('mic').onclick=listen;
$('typeBtn').onclick=()=>{$('form').hidden=!$('form').hidden;$('input').focus()};
$('form').onsubmit=e=>{e.preventDefault();const v=$('input').value;$('input').value='';if(v)handle(v)};
speechSynthesis.getVoices();
