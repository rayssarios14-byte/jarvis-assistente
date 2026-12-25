// J.A.R.V.I.S. — recriação limpa equivalente ao pacote original
// (Jarvis.tsx + JarvisSphere.tsx + useJarvis.ts + jarvis-speech.ts),
// sem rota paga: voz do navegador pt-BR é o padrão.
// Cérebro: chama o Worker configurado em config.js (brainUrl).
// URL vazia ou backend fora do ar = modo local, sem travar.
// Nunca coloque chave de API aqui no front-end.
const chatHistory = [];
async function onAsk(pergunta){
  const url = (window.JARVIS_CONFIG || {}).brainUrl;
  if (!url) return {text:"Ainda não estou ligado a uma IA. Posso ajudar com hora, contas, timers, lembretes, notas, lista e memória."};
  try {
    const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 45000);
    const resp = await fetch(url, { method:'POST', signal:ctrl.signal,
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ message:pergunta, history:chatHistory.slice(-10),
        memory: window.JarvisLogic.memoryContext(getMemRaw()), search: window.JarvisLogic.wantsSearch(pergunta) }) });
    clearTimeout(timer);
    const data = await resp.json().catch(()=>null);
    if (!resp.ok || !data || !data.reply)
      return {text:(data && data.error) || "Meu cérebro não respondeu agora, mas os comandos locais continuam funcionando."};
    chatHistory.push({role:'user',text:pergunta},{role:'model',text:data.reply});
    return {text:data.reply, sources:data.sources||[], searched:!!data.searched};
  } catch(e){ return {text:"Não consegui alcançar meu cérebro agora. Os comandos locais continuam funcionando."}; }
}
function getMemRaw(){ try{return JSON.parse(localStorage.getItem('jarvis-memoria')||'[]')}catch(e){return[]} }

const $=id=>document.getElementById(id);
const stateEl=$('state'),capEl=$('caption'),timersEl=$('timers');
const L=window.JarvisLogic;
function setNet(){const el=$('stNet');if(el)el.textContent=navigator.onLine?'🌐 online':'🌐 offline'}
addEventListener('online',setNet);addEventListener('offline',setNet);setNet();
function setMic(s){const el=$('stMic');if(el)el.textContent='🎙 '+s}
function setErr(s){const el=$('stErr');if(el)el.textContent=s||''}
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
let mode='idle', level=0, awakeUntil=0, pendingConfirm=null; // idle|listening|thinking|speaking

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
function pickVoice(){
  const vs=speechSynthesis.getVoices().filter(v=>v.lang&&v.lang.toLowerCase().startsWith('pt'));
  const saved=localStorage.getItem('jarvis-voz');
  return vs.find(v=>v.name===saved)
    || vs.find(v=>/natural|neural|online/i.test(v.name))
    || vs.find(v=>v.lang==='pt-BR'&&v.localService) || vs.find(v=>v.lang==='pt-BR') || vs[0] || null;
}
function fillVoices(){const sel=$('voiceSel'); if(!sel)return;
  const vs=speechSynthesis.getVoices().filter(v=>v.lang&&v.lang.toLowerCase().startsWith('pt'));
  sel.innerHTML=''; vs.forEach(v=>{const o=document.createElement('option');o.value=v.name;o.textContent=v.name+' ('+v.lang+')';sel.appendChild(o)});
  const cur=pickVoice(); if(cur)sel.value=cur.name;
  sel.onchange=()=>{localStorage.setItem('jarvis-voz',sel.value);speak('Voz alterada. Assim está bom?');};
  const rate=$('rate'); if(rate){rate.value=localStorage.getItem('jarvis-rate')||'1';
    rate.onchange=()=>localStorage.setItem('jarvis-rate',rate.value);}}
if('speechSynthesis' in window)speechSynthesis.onvoiceschanged=fillVoices;
function speak(text){
  capEl.textContent=text; mode='speaking'; stateEl.textContent='Falando… diga “Jarvis, pare” para interromper';
  const u=new SpeechSynthesisUtterance(text); u.lang='pt-BR';
  u.rate=parseFloat(localStorage.getItem('jarvis-rate')||'1')||1; u.pitch=0.95;
  const v=pickVoice(); if(v)u.voice=v;
  u.onboundary=()=>level=0.7;
  u.onend=()=>{mode='idle';stateEl.textContent='Diga “Jarvis” ou toque no microfone';};
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}

// ---------- Memória local ----------
const MEM='jarvis-memoria';
const getMem=()=>L.normalizeMemory(getMemRaw());
const setMem=m=>{localStorage.setItem(MEM,JSON.stringify(L.normalizeMemory(m)));renderPanels();};
const NOTES='jarvis-notas', TODO='jarvis-lista';
const getNotes=()=>{try{return JSON.parse(localStorage.getItem(NOTES)||'[]')}catch(e){return[]}};
const setNotes=n=>{localStorage.setItem(NOTES,JSON.stringify(n));renderPanels();};
const getTodo=()=>{try{return JSON.parse(localStorage.getItem(TODO)||'[]')}catch(e){return[]}};
const setTodo=t=>{localStorage.setItem(TODO,JSON.stringify(t));renderPanels();};
function fillList(id,items,empty){const el=$(id); if(!el)return; el.innerHTML='';
  if(!items.length){const li=document.createElement('li');li.className='empty';li.textContent=empty;el.appendChild(li);return;}
  items.slice(0,8).forEach(it=>{const li=document.createElement('li');li.textContent=it.text;if(it.done)li.className='done';el.appendChild(li);});}
function renderPanels(){
  const now=new Date();
  if($('clock'))$('clock').textContent=now.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  if($('dateLine'))$('dateLine').textContent=now.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
  fillList('remList',getRem().filter(r=>!r.done).sort((a,b)=>a.when-b.when)
    .map(r=>({text:r.text+' · '+new Date(r.when).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})})),'Sem lembretes');
  fillList('todoList',getTodo(),'Lista vazia');
  fillList('memList',getMem().slice().reverse(),'Nada guardado');
  fillList('noteList',getNotes().slice().reverse(),'Sem notas');
  const b=$('stBrain'); if(b)b.textContent=(window.JARVIS_CONFIG||{}).brainUrl?'🧠 cérebro ligado':'🧠 modo local';
}
setInterval(renderPanels,30000);

// ---------- Lembretes locais persistentes ----------
const REM='jarvis-lembretes';
const getRem=()=>JSON.parse(localStorage.getItem(REM)||'[]');
const setRem=r=>localStorage.setItem(REM,JSON.stringify(r));
// ---------- Timers ----------
let timers=[];
function addTimer(seg,label){
  const end=Date.now()+seg*1000; timers.push({end,label});
  speak(`Timer de ${label} iniciado.`);
}
setInterval(()=>{
  const now=Date.now(); timers=timers.filter(t=>{
    if(now>=t.end){beep();speak(`Tempo esgotado: ${t.label}.`);return false} return true});
  const rems=getRem();let changed=false;
  for(const r of rems){if(!r.done&&now>=r.when){r.done=true;changed=true;beep();speak('Lembrete: '+r.text+'.');
    if('Notification' in window&&Notification.permission==='granted')new Notification('Jarvis',{body:r.text});}}
  if(changed)setRem(rems);
  timersEl.textContent=timers.map(t=>{const s=Math.ceil((t.end-now)/1000);
    return '⏱ '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}).join('  ');
renderPanels();
},1000);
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
  if(pendingConfirm){
    if(/^(sim|confirmo|pode|isso)$/.test(text)){const fn=pendingConfirm;pendingConfirm=null;return fn();}
    if(/^(não|nao|cancela|deixa)$/.test(text)){pendingConfirm=null;return speak('Cancelado, nada foi apagado.');}
    return speak('Responda sim para confirmar ou não para cancelar.');
  }
  let mm;
  if(mm=text.match(/^(?:corrija|corrige|atualize)(?: a)? memória:? (.+?) para (.+)$/)){
    const r=L.updateMemory(getMem(),mm[1],mm[2]);
    if(!r.changed)return speak('Não achei isso na memória para corrigir.');
    setMem(r.mem); return speak('Memória corrigida: '+r.changed.text+'.');}
  if(mm=text.match(/^(?:esqueça|esqueca|apague da memória|apaga da memória) (.+)$/)&&!/tudo/.test(mm[1])){
    const r=L.removeMemory(getMem(),mm[1]);
    if(!r.removed)return speak('Não achei isso na memória.');
    setMem(r.mem); return speak('Esqueci: '+r.removed.text+'.');}
  if(/exportar memória|exporta a memória/.test(text)){
    const blob=new Blob([L.exportMemory(getMem())],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='jarvis-memoria.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    return speak('Memória exportada em arquivo.');}
  if(mm=text.match(/^(?:anote|nota:?|guarde a nota) (.+)$/)){
    setNotes(L.addItem(getNotes(),mm[1])); return speak('Nota guardada.');}
  if(/minhas notas|listar notas|o que anotei/.test(text)){const n=getNotes();
    return speak(n.length?'Notas: '+n.map(x=>x.text).join('; ')+'.':'Nenhuma nota guardada.');}
  if(mm=text.match(/^(?:adicione|adiciona|coloque|coloca) (.+?) (?:na|à) lista$/)){
    setTodo(L.addItem(getTodo(),mm[1])); return speak('Adicionado na lista: '+mm[1]+'.');}
  if(/minha lista|listar lista|o que tem na lista/.test(text)){const t=getTodo().filter(x=>!x.done);
    return speak(t.length?'Na lista: '+t.map(x=>x.text).join(', ')+'.':'Lista vazia.');}
  if(mm=text.match(/^(?:concluí|conclui|feito|marque como feito) (.+)$/)){
    const r=L.completeItem(getTodo(),mm[1]);
    if(!r.changed)return speak('Não achei esse item aberto na lista.');
    setTodo(r.list); return speak('Feito: '+r.changed.text+'.');}
  if(/^(?:apague|apaga|limpe|limpa) a lista$/.test(text)){
    pendingConfirm=()=>{setTodo([]);return speak('Lista apagada.');};
    return speak('Tem certeza que quer apagar a lista toda? Responda sim ou não.');}
  if(/^(?:apague|apaga) (?:as )?notas$/.test(text)){
    pendingConfirm=()=>{setNotes([]);return speak('Notas apagadas.');};
    return speak('Tem certeza que quer apagar todas as notas? Responda sim ou não.');}
  if(/que horas|hora(s)? (são|agora)/.test(text))return speak('Agora são '+now.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+'.');
  if(/que dia|data de hoje|dia é hoje/.test(text))return speak('Hoje é '+now.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric'})+'.');
  let m=text.match(/timer de (\d+)\s*(segundo|minuto|hora)/)||text.match(/cronômetro de (\d+)\s*(segundo|minuto|hora)/);
  if(m){const n=+m[1],mult=m[2].startsWith('hora')?3600:m[2].startsWith('minuto')?60:1;
    return addTimer(n*mult,n+' '+m[2]+(n>1?'s':''));}
  const rem=L.parseReminder(text,now);
  if(rem){const r=getRem();r.push({text:rem.text,when:rem.when,done:false});setRem(r);renderPanels();
    if('Notification' in window&&Notification.permission==='default')Notification.requestPermission();
    return speak('Lembrete guardado: '+rem.text+', '+new Date(rem.when).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+'.');}
  if(/briefing|o que tenho hoje|resumo do dia/.test(text))return speak(L.briefing(now,getRem(),getMem(),getNotes(),getTodo()));
  if(/meus lembretes|listar lembretes/.test(text)){const r=getRem().filter(x=>!x.done);
    return speak(r.length?'Lembretes: '+r.map(x=>x.text+' em '+new Date(x.when).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})).join('; ')+'.':'Nenhum lembrete pendente.');}
  if(/cancela.*lembretes|apaga.*lembretes/.test(text)){
    pendingConfirm=()=>{setRem([]);renderPanels();return speak('Lembretes apagados.');};
    return speak('Tem certeza que quer apagar todos os lembretes? Responda sim ou não.');}
  m=text.match(/lembre que (.+)/)||text.match(/guarda que (.+)/);
  if(m){setMem(L.addMemory(getMem(),m[1]));return speak('Guardado na memória.');}
  if(/o que você lembra|o que sabe de mim/.test(text)){const mem=getMem();
    return speak(mem.length?'Eu lembro que: '+mem.map(x=>x.text).join('; ')+'.':'Ainda não guardei nada sobre você. Diga: lembre que…');}
  if(/esqueça tudo|apaga a memória/.test(text)){
    pendingConfirm=()=>{setMem([]);return speak('Memória apagada.');};
    return speak('Tem certeza que quer apagar toda a memória? Responda sim ou não.');}
  m=text.match(/quanto é ([\d\s+\-*/x×().,%]+)/)||text.match(/calcula ([\d\s+\-*/x×().,%]+)/);
  if(m){try{let expr=m[1].replace(/,/g,'.').replace(/[x×]/g,'*')
      .replace(/(\d+(?:\.\d+)?)\s*%\s*de\s*(\d+(?:\.\d+)?)/g,'($1/100*$2)');
    if(!/^[\d\s+\-*/().]+$/.test(expr))throw 0;
    const r=L.calc(m[1]);
    return speak('Dá '+String(Math.round(r*100)/100).replace('.',',')+'.');}
    catch(e){return speak('Não consegui fazer essa conta.');}}
  if(/piada/.test(text))return speak('Por que o computador foi ao médico? Porque estava com vírus.');
  mode='thinking';stateEl.textContent=L.wantsSearch(raw)?'Pesquisando com fontes…':'Pensando…';
  const ans=await onAsk(raw);
  const srcEl=$('sources'); if(srcEl){srcEl.innerHTML='';
    (ans.sources||[]).forEach(src=>{const a=document.createElement('a');
      a.href=src.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent='Fonte: '+src.title;srcEl.appendChild(a);});}
  speak(ans.text+(ans.searched?' Fontes na tela.':''));
}

// ---------- Ouvir: ativação "Jarvis", janela 12s ----------
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let rec=null,listening=false;
function listen(){
  if(!SR){stateEl.textContent='Este navegador não ouve voz — use Digitar.';$('form').hidden=false;return}
  if(listening)return;
  rec=new SR();rec.lang='pt-BR';rec.interimResults=false;rec.continuous=false;
  rec.onstart=()=>{listening=true;setMic('ouvindo');setErr('');mode='listening';stateEl.textContent='Ouvindo…';level=0.5};
  rec.onresult=e=>{
    const said=e.results[0][0].transcript.trim();
    const awake=Date.now()<awakeUntil||/^jarvis\b/i.test(said);
    if(!awake){stateEl.textContent='Diga “Jarvis” para ativar.';return}
    awakeUntil=Date.now()+12000; // janela de conversa 12s
    handle(said);
  };
  rec.onend=()=>{listening=false;setMic('pronto');if(mode==='listening')mode='idle'};
  rec.onerror=e=>{listening=false;setMic('erro');
    const msg=e.error==='not-allowed'?'Permissão do microfone negada. Libere nas configurações do navegador ou use Digitar.'
      :e.error==='no-speech'?'Não ouvi nada. Tente de novo, mais perto do microfone.'
      :e.error==='network'?'Sem rede para reconhecer a voz. Use Digitar.'
      :'Microfone indisponível ('+(e.error||'erro')+'). Use Digitar.';
    stateEl.textContent=msg;setErr(msg);$('form').hidden=false;};
  try{rec.start()}catch(e){}
}
$('mic').onclick=listen;
$('typeBtn').onclick=()=>{$('form').hidden=!$('form').hidden;$('input').focus()};
$('form').onsubmit=e=>{e.preventDefault();const v=$('input').value;$('input').value='';if(v)handle(v)};
speechSynthesis.getVoices(); fillVoices(); renderPanels();
if($('briefBtn'))$('briefBtn').onclick=()=>handle('briefing do dia');
if($('exportBtn'))$('exportBtn').onclick=()=>handle('exportar memória');
// mobile: tocar no título alterna painéis
document.querySelector('h1').onclick=()=>{document.querySelectorAll('.panel').forEach(el=>el.classList.toggle('open'))};
