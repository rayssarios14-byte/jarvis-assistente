// J.A.R.V.I.S. — recriação limpa equivalente ao pacote original
// (Jarvis.tsx + JarvisSphere.tsx + useJarvis.ts + jarvis-speech.ts),
// sem rota paga: voz do navegador pt-BR é o padrão.
// Cérebro: chama o Worker configurado em config.js (brainUrl).
// URL vazia ou backend fora do ar = modo local, sem travar.
// Nunca coloque chave de API aqui no front-end.
const chatHistory = [];
async function onAsk(pergunta,image){
  const url = (window.JARVIS_CONFIG || {}).brainUrl;
  if (!url) return {text:"Ainda não estou ligado a uma IA. Posso ajudar com hora, contas, timers, lembretes, notas, lista e memória."};
  try {
    const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 45000);
    const resp = await fetch(url, { method:'POST', signal:ctrl.signal,
      headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ message:pergunta, history:chatHistory.slice(-10),
        memory: window.JarvisLogic.memoryContext(getMemRaw()), search: !image && window.JarvisLogic.wantsSearch(pergunta), image: image||undefined }) });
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
const MODE_COLOR={idle:[90,180,255],listening:[127,212,255],thinking:[160,120,255],speaking:[255,217,127]};
function draw(now){
  birth=Math.min(1,birth+0.004); // "nasce do caos" ~4s
  ctx.clearRect(0,0,W,H);
  const cx=W/2,cy=H*0.42;
  const pulse=mode==='thinking'?1+Math.sin(now/280)*0.05:mode==='listening'?1+Math.sin(now/180)*0.03:1;
  const R=Math.min(W,H)*0.30*(1+level*0.35)*birth*pulse;
  rot+=0.0025+(mode==='speaking'?0.004:mode==='thinking'?0.008:0);
  const [cr,cg,cb]=MODE_COLOR[mode]||MODE_COLOR.idle;
  // anéis HUD girando (estilo filme)
  for(let i=0;i<3;i++){
    const rr=R*(1.18+i*0.16),tilt=0.32+i*0.14,dir=i%2?-1:1;
    ctx.save();ctx.translate(cx,cy);ctx.rotate(dir*now/(2600+i*900));ctx.scale(1,tilt);
    ctx.strokeStyle=`rgba(${cr},${cg},${cb},${0.5-i*0.12})`;ctx.lineWidth=i===0?2:1.2;
    ctx.setLineDash(i===1?[26,14]:i===2?[4,10]:[]);
    ctx.beginPath();ctx.arc(0,0,rr,0,Math.PI*2);ctx.stroke();
    // marcas de mira no anel
    ctx.setLineDash([]);ctx.fillStyle=`rgba(${cr},${cg},${cb},.9)`;
    for(let k=0;k<4;k++){const a=k*Math.PI/2;ctx.fillRect(Math.cos(a)*rr-2,-2+Math.sin(a)*rr,4,4);}
    ctx.restore();
  }
  // núcleo brilhante
  const grad=ctx.createRadialGradient(cx,cy,0,cx,cy,R*0.55);
  grad.addColorStop(0,`rgba(${cr},${cg},${cb},${0.20+level*0.25})`);grad.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=grad;ctx.beginPath();ctx.arc(cx,cy,R*0.55,0,7);ctx.fill();
  for(const q of pts){
    const chaos=(1-birth)*140;
    const x0=Math.sin(q.t)*Math.cos(q.p+rot),y0=Math.cos(q.t),z0=Math.sin(q.t)*Math.sin(q.p+rot);
    const x=cx+x0*R*q.r+(Math.random()-0.5)*chaos;
    const y=cy+y0*R*q.r+(Math.random()-0.5)*chaos;
    const s=(z0+1.6)/2.6, a=0.25+s*0.75;
    ctx.fillStyle=`rgba(${cr},${cg},${cb},${a})`;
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
    || vs.find(v=>/natural|neural/i.test(v.name)&&/male|masculin|antonio|daniel|felipe|ricardo/i.test(v.name))
    || vs.find(v=>/natural|neural|online/i.test(v.name))
    || vs.find(v=>v.lang==='pt-BR'&&v.localService) || vs.find(v=>v.lang==='pt-BR') || vs[0] || null;
}
function fillVoices(){const sel=$('voiceSel'); if(!sel)return;
  const vs=speechSynthesis.getVoices().filter(v=>v.lang&&v.lang.toLowerCase().startsWith('pt'));
  sel.innerHTML=''; vs.forEach(v=>{const o=document.createElement('option');o.value=v.name;o.textContent=v.name+' ('+v.lang+')';sel.appendChild(o)});
  const cur=pickVoice(); if(cur)sel.value=cur.name;
  sel.onchange=()=>{localStorage.setItem('jarvis-voz',sel.value);speak('Voz alterada. Assim está bom?');};
  const rate=$('rate'); if(rate){rate.value=localStorage.getItem('jarvis-rate')||'0.98';
    rate.onchange=()=>localStorage.setItem('jarvis-rate',rate.value);}
  const pitch=$('pitch'); if(pitch){pitch.value=localStorage.getItem('jarvis-pitch')||'0.85';
    pitch.onchange=()=>{localStorage.setItem('jarvis-pitch',pitch.value);speak('Tom ajustado, senhor.');};}
  const snd=$('soundTgl'); if(snd){snd.checked=localStorage.getItem('jarvis-sons')==='1';
    snd.onchange=()=>{localStorage.setItem('jarvis-sons',snd.checked?'1':'0');if(snd.checked)blip(1200);};}}
if('speechSynthesis' in window)speechSynthesis.onvoiceschanged=fillVoices;
function speak(text){
  capEl.textContent=text; mode='speaking'; stateEl.textContent='Falando… diga “Jarvis, pare” para interromper';
  const u=new SpeechSynthesisUtterance(text); u.lang='pt-BR';
  u.rate=parseFloat(localStorage.getItem('jarvis-rate')||'0.98')||0.98; u.pitch=parseFloat(localStorage.getItem('jarvis-pitch')||'0.85')||0.85;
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
const SHORT='jarvis-atalhos', EVENTS='jarvis-agenda';
const getShort=()=>{try{return L.normalizeShortcuts(JSON.parse(localStorage.getItem(SHORT)||'[]'))}catch(e){return[]}};
const setShort=v=>{localStorage.setItem(SHORT,JSON.stringify(L.normalizeShortcuts(v)));renderPanels();};
const getEvents=()=>{try{return JSON.parse(localStorage.getItem(EVENTS)||'[]')}catch(e){return[]}};
const setEvents=v=>{localStorage.setItem(EVENTS,JSON.stringify(v));renderPanels();};
function renderPanels(){
  const now=new Date();
  if($('clock'))$('clock').textContent=now.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  if($('dateLine'))$('dateLine').textContent=now.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'});
  fillList('remList',getRem().filter(r=>!r.done).sort((a,b)=>a.when-b.when)
    .map(r=>({text:r.text+' · '+new Date(r.when).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})})),'Sem lembretes');
  fillList('todoList',getTodo(),'Lista vazia');
  fillList('memList',getMem().slice().reverse(),'Nada guardado');
  fillList('noteList',getNotes().slice().reverse(),'Sem notas');
  fillList('eventList',L.upcomingEvents(getEvents(),now,6).map(e=>({text:e.title+' · '+new Date(e.when).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+(e.location?' · '+e.location:'')})),'Importe um .ics do Google Agenda');
  fillList('shortcutList',getShort().map(x=>({text:x.name+' → '+x.command})),'“crie atalho X para …”');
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
function blip(freq){ if(localStorage.getItem('jarvis-sons')!=='1')return;
  try{const a=new(window.AudioContext||window.webkitAudioContext)();const o=a.createOscillator(),g=a.createGain();
  o.type='sine';o.frequency.value=freq||880;o.connect(g);g.connect(a.destination);
  g.gain.setValueAtTime(0.06,a.currentTime);g.gain.exponentialRampToValueAtTime(0.001,a.currentTime+0.35);
  o.start();o.stop(a.currentTime+0.4);}catch(e){} }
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
    if(/^(não|nao|cancela|deixa)$/.test(text)){pendingConfirm=null;return speak('Cancelado, senhor.');}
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

  // --- Controle/automações (confirmação antes de ação externa) ---
  if(/^(modo foco|foco)( de (\d+) minutos)?$/.test(text)){
    const mins=parseInt((text.match(/(\d+)/)||[])[1]||'25',10);
    document.body.classList.add('focus'); blip(660);
    addTimer(mins*60,mins+' minutos de foco');
    setTimeout(()=>document.body.classList.remove('focus'),mins*60*1000);
    return speak('Modo foco por '+mins+' minutos, senhor. Painéis recolhidos. Diga “sair do foco” para encerrar antes.');}
  if(/sair do foco|encerrar foco|fim do foco/.test(text)){document.body.classList.remove('focus');return speak('Foco encerrado.');}
  if(/rotina da manhã|rotina da manha|bom dia jarvis/.test(text))return speak(L.routine('manhã',now,getRem(),getMem(),getNotes(),getTodo()));
  if(/rotina da noite|boa noite jarvis|fechar o dia/.test(text))return speak(L.routine('noite',now,getRem(),getMem(),getNotes(),getTodo()));
  if(mm=text.match(/^(?:crie|criar|salve) atalho (.+?) para (.+)$/)){
    setShort(L.addShortcut(getShort(),mm[1],mm[2]));blip(1000);
    return speak('Atalho “'+mm[1]+'” criado. Diga “atalho '+mm[1]+'” para executar.');}
  if(/meus atalhos|listar atalhos/.test(text)){const a=getShort();
    return speak(a.length?'Atalhos: '+a.map(x=>x.name).join(', ')+'.':'Nenhum atalho ainda. Diga: crie atalho trabalho para abra o Gmail.');}
  if(mm=text.match(/^(?:apague|apaga|exclua) atalho (.+)$/)){
    const r=L.removeShortcut(getShort(),mm[1]);
    if(!r.removed)return speak('Não achei esse atalho.');setShort(r.list);return speak('Atalho apagado.');}
  if(mm=text.match(/^(?:atalho|execute|executar) (.+)$/)){
    const a=L.findShortcut(getShort(),mm[1]);
    if(a)return handle(a.command);
    if(/^atalho /.test(text))return speak('Não achei o atalho '+mm[1]+'.');}
  const openCmd=L.parseOpenCommand(text);
  if(openCmd){
    pendingConfirm=()=>{blip(1200);window.open(openCmd.url,'_blank','noopener');
      return speak('Abrindo '+openCmd.label+(openCmd.query?' — '+openCmd.query:'')+', senhor.');};
    return speak('Posso abrir '+openCmd.label+(openCmd.query?' buscando “'+openCmd.query+'”':'')+' em outra aba. Confirma? Responda sim ou não.');}
  if(/^(abra|abrir) (a )?(câmera|camera)|o que você vê|o que voce ve|analise (a )?foto|descreva (a )?imagem/.test(text))return startCamera();
  if(/minha agenda|compromissos|o que tenho na agenda/.test(text)){
    const ev=L.upcomingEvents(getEvents(),now,5);
    return speak(ev.length?'Próximos compromissos: '+ev.map(e=>e.title+', '+new Date(e.when).toLocaleString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})).join('; ')+'.'
      :'Agenda local vazia. Toque em “Importar agenda .ics” no painel, ou diga “abra a agenda” para o Google Agenda. Não leio seu e-mail nem agenda online sem você importar ou abrir.');}
  if(/sugestões|sugestoes|o que sugere|alguma sugestão/.test(text))
    return speak(L.proactiveSuggestions(now,getRem(),getTodo(),getNotes()).join(' '));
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


// ---------- Visão: câmera opcional (permissão) / foto do aparelho ----------
let camStream=null;
async function analyzeImage(dataUrl){
  const [head,data]=String(dataUrl).split(',');
  const mimeType=(head.match(/data:([^;]+)/)||[])[1]||'image/jpeg';
  const v=L.validateImage({mimeType,data});
  if(!v.ok)return speak('Não consegui usar essa imagem: '+v.error+'.');
  mode='thinking';stateEl.textContent='Analisando imagem…';
  const ans=await onAsk('Descreva o que você vê nesta imagem, em português, curto e útil. Se houver texto, leia o essencial.',{mimeType,data});
  speak(ans.text);
}
function shrinkAndAnalyze(source,w,h){
  const max=1024,scale=Math.min(1,max/Math.max(w,h));
  const c=document.createElement('canvas');c.width=Math.round(w*scale);c.height=Math.round(h*scale);
  c.getContext('2d').drawImage(source,0,0,c.width,c.height);
  const url=c.toDataURL('image/jpeg',0.8);
  const shot=$('shot');if(shot){shot.src=url;shot.hidden=false;setTimeout(()=>shot.hidden=true,12000);}
  analyzeImage(url);
}
async function startCamera(){
  blip(900);
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
    speak('Câmera não disponível aqui. Escolha uma foto do aparelho.');$('photoFile').click();return;}
  try{
    camStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'},audio:false});
    const v=$('cam');v.srcObject=camStream;v.hidden=false;await v.play();
    speak('Câmera ligada, senhor. Capturando em 2 segundos. A foto vai só para análise e não fica guardada.');
    setTimeout(()=>{shrinkAndAnalyze(v,v.videoWidth||640,v.videoHeight||480);stopCamera();},2000);
  }catch(e){
    speak('Sem permissão de câmera. Você pode escolher uma foto do aparelho.');
    $('photoFile').click();
  }
}
function stopCamera(){if(camStream)camStream.getTracks().forEach(t=>t.stop());camStream=null;const v=$('cam');if(v){v.hidden=true;v.srcObject=null;}}
if($('camBtn'))$('camBtn').onclick=startCamera;
if($('photoFile'))$('photoFile').onchange=e=>{const f=e.target.files[0];if(!f)return;
  const img=new Image();img.onload=()=>{shrinkAndAnalyze(img,img.naturalWidth,img.naturalHeight);URL.revokeObjectURL(img.src);};
  img.src=URL.createObjectURL(f);e.target.value='';};

// ---------- Agenda: importar .ics (Google Agenda exporta) ----------
if($('icsBtn'))$('icsBtn').onclick=()=>$('icsFile').click();
if($('icsFile'))$('icsFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;
  try{const ev=L.parseICS(await f.text());
    if(!ev.length)return speak('Não achei compromissos nesse arquivo .ics.');
    setEvents(ev);blip(1100);
    speak('Agenda importada: '+ev.length+' compromisso(s). Diga “minha agenda” para ouvir os próximos.');
  }catch(err){speak('Não consegui ler esse arquivo de agenda.');}
  e.target.value='';};

// ---------- Iniciativa + saudação ao abrir ----------
(function initiative(){
  const sug=L.proactiveSuggestions(new Date(),getRem(),getTodo(),getNotes());
  const el=$('suggest');if(el)el.textContent='💡 '+sug[0];
  capEl.textContent=L.greeting(new Date());
  let greeted=false;
  const greetOnce=()=>{if(greeted)return;greeted=true;blip(1000);speak(L.greeting(new Date())+' '+sug[0]);};
  $('mic').addEventListener('click',greetOnce,{once:true});
})();
