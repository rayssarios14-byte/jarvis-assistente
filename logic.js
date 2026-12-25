// Lógica pura do Jarvis (testável em Node e no navegador)
(function(root){
function parseReminder(text, now){
  now = now || new Date(); const t = text.toLowerCase();
  let m = t.match(/lembre-?me(?: de)? (.+?) (?:amanhã|amanha)? ?(?:às|as) (\d{1,2})(?:[:h](\d{2}))?/);
  let tomorrow=false;
  if(!m){ m=t.match(/lembre-?me(?: de)? (.+?) (amanhã|amanha)(?: (?:às|as) (\d{1,2})(?:[:h](\d{2}))?)?/); if(m){tomorrow=true; m=[m[0],m[1],m[3]||'9',m[4]];} }
  if(!m) return null; if(/amanh/.test(t)) tomorrow=true;
  const when=new Date(now); if(tomorrow) when.setDate(when.getDate()+1);
  when.setHours(+m[2], +(m[3]||0), 0, 0);
  if(!tomorrow && when<=now) when.setDate(when.getDate()+1);
  return {text:m[1].trim(), when:when.getTime()};
}
let seq=0;
function normalizeMemory(mem, now){ now=now||Date.now(); if(!Array.isArray(mem))return[];
  return mem.map((x,i)=> typeof x==='string'
    ? {id:'m'+(now+i),text:x,created:now,updated:now}
    : {id:String(x.id||('m'+(now+i))),text:String(x.text||''),created:x.created||now,updated:x.updated||x.created||now}
  ).filter(x=>x.text.trim());}
function addMemory(mem,text,now){now=now||Date.now();const m=normalizeMemory(mem,now);
  const clean=String(text||'').trim(); if(!clean)return m;
  const found=m.find(x=>x.text.toLowerCase()===clean.toLowerCase());
  if(found){found.updated=now;return m;}
  m.push({id:'m'+now+'-'+(++seq),text:clean,created:now,updated:now}); return m;}
function findIn(m,query){const q=String(query||'').toLowerCase().trim(); if(!q)return null;
  return m.find(x=>x.text.toLowerCase().includes(q))||m.find(x=>q.split(/\s+/).some(w=>w.length>3&&x.text.toLowerCase().includes(w)))||null;}
function findMemory(mem,query){return findIn(normalizeMemory(mem),query);}
function updateMemory(mem,query,newText,now){now=now||Date.now();const m=normalizeMemory(mem,now);
  const f=findIn(m,query); if(!f)return{mem:m,changed:null};
  f.text=String(newText).trim(); f.updated=now; return{mem:m,changed:f};}
function removeMemory(mem,query){const m=normalizeMemory(mem);const f=findIn(m,query);
  return f?{mem:m.filter(x=>x.id!==f.id),removed:f}:{mem:m,removed:null};}
function exportMemory(mem){return JSON.stringify({app:'jarvis',exportedAt:new Date().toISOString(),memory:normalizeMemory(mem)},null,2);}
function memoryContext(mem,max){return normalizeMemory(mem).slice(-(max||20)).map(x=>x.text);}
function addItem(list,text,now){now=now||Date.now();const l=Array.isArray(list)?list.slice():[];
  const clean=String(text||'').trim(); if(clean)l.push({id:'i'+now+'-'+(++seq),text:clean,done:false,created:now});return l;}
function completeItem(list,query){const l=(list||[]).map(x=>({...x}));const q=String(query||'').toLowerCase();
  const f=l.find(x=>!x.done&&x.text.toLowerCase().includes(q)); if(f)f.done=true; return{list:l,changed:f||null};}
function briefing(now, reminders, memory, notes, list){
  now=now||new Date(); reminders=reminders||[]; memory=memory||[]; notes=notes||[]; list=list||[];
  const h=now.getHours(), greet=h<12?'Bom dia':h<18?'Boa tarde':'Boa noite';
  const fmt=t=>new Date(t).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  const pending=reminders.filter(r=>!r.done&&r.when>=now.getTime()).sort((a,b)=>a.when-b.when);
  const today=pending.filter(r=>new Date(r.when).toDateString()===now.toDateString());
  let s=greet+'. Hoje é '+now.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})+', agora são '+fmt(now)+'. ';
  s+= today.length? 'Hoje: '+today.map(r=>r.text+' às '+fmt(r.when)).join('; ')+'. '
      : pending.length? 'Sem lembretes hoje. Próximo: '+pending[0].text+' em '+new Date(pending[0].when).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})+'. '
      : 'Nenhum lembrete pendente. ';
  const open=list.filter(x=>!x.done);
  if(open.length)s+='Lista aberta com '+open.length+' item(ns): '+open.slice(0,5).map(x=>x.text).join(', ')+'. ';
  if(notes.length)s+='Você tem '+notes.length+' nota(s) guardada(s). ';
  if(memory.length)s+='Na memória tenho '+memory.length+' item(ns).';
  return s;}
function calc(expr){ let e=String(expr).replace(/,/g,'.').replace(/[x×]/g,'*').replace(/(\d+(?:\.\d+)?)\s*%\s*de\s*(\d+(?:\.\d+)?)/g,'($1/100*$2)');
  if(!/^[\d\s+\-*/().]+$/.test(e)) throw new Error('expr');
  return Function('"use strict";return('+e+')')();}
function wantsSearch(text){return /(pesquis|notícia|noticia|clima|tempo hoje|cotação|cotacao|dólar|dolar|preço|preco|quem ganhou|resultado|atual|agora no mundo)/i.test(text||'');}

// --- Evolução Homem de Ferro: saudação, controle, agenda, iniciativa ---
function greeting(now){now=now||new Date();const h=now.getHours();
  const g=h<5?'Boa madrugada':h<12?'Bom dia':h<18?'Boa tarde':'Boa noite';
  return g+', senhor. Sistemas online. Como posso ajudar?';}
const APP_LINKS={
  youtube:{label:'YouTube',url:'https://www.youtube.com',search:q=>'https://www.youtube.com/results?search_query='+encodeURIComponent(q)},
  whatsapp:{label:'WhatsApp Web',url:'https://web.whatsapp.com'},
  maps:{label:'Google Maps',url:'https://www.google.com/maps',search:q=>'https://www.google.com/maps/search/'+encodeURIComponent(q)},
  spotify:{label:'Spotify Web',url:'https://open.spotify.com',search:q=>'https://open.spotify.com/search/'+encodeURIComponent(q)},
  gmail:{label:'Gmail',url:'https://mail.google.com'},
  agenda:{label:'Google Agenda',url:'https://calendar.google.com'},
  calendario:{label:'Google Agenda',url:'https://calendar.google.com'},
  google:{label:'Google',url:'https://www.google.com',search:q=>'https://www.google.com/search?q='+encodeURIComponent(q)},
  instagram:{label:'Instagram',url:'https://www.instagram.com'},
  github:{label:'GitHub',url:'https://github.com'}};
function parseOpenCommand(text){
  const t=String(text||'').toLowerCase().trim();
  let m=t.match(/^(?:abra|abrir|abre) (?:o |a )?(\w+)(?: (?:e )?(?:pesquise|busque|procure|toque|coloque) (.+))?$/);
  if(m&&APP_LINKS[m[1]]){const app=APP_LINKS[m[1]];const q=m[2];
    return{app:m[1],label:app.label,url:q&&app.search?app.search(q):app.url,query:q||null};}
  m=t.match(/^(?:pesquise|busque|procure) (.+?) no (youtube|google|spotify|maps)$/);
  if(m){const app=APP_LINKS[m[2]];return{app:m[2],label:app.label,url:app.search(m[1]),query:m[1]};}
  m=t.match(/^(?:como chegar (?:em|a|ao)|rota para|mapa de) (.+)$/);
  if(m)return{app:'maps',label:'Google Maps',url:APP_LINKS.maps.search(m[1]),query:m[1]};
  return null;}
function normalizeShortcuts(list){if(!Array.isArray(list))return[];
  return list.filter(x=>x&&x.name&&x.command).map(x=>({name:String(x.name).toLowerCase().trim(),command:String(x.command).trim(),created:x.created||Date.now()}));}
function addShortcut(list,name,command,now){const l=normalizeShortcuts(list).filter(x=>x.name!==String(name).toLowerCase().trim());
  l.push({name:String(name).toLowerCase().trim(),command:String(command).trim(),created:now||Date.now()});return l;}
function findShortcut(list,name){const n=String(name||'').toLowerCase().trim();
  return normalizeShortcuts(list).find(x=>x.name===n)||null;}
function removeShortcut(list,name){const n=String(name||'').toLowerCase().trim();const l=normalizeShortcuts(list);
  const f=l.find(x=>x.name===n);return{list:l.filter(x=>x.name!==n),removed:f||null};}
function routine(name,now,reminders,memory,notes,list){
  now=now||new Date();
  if(/noite/.test(name)){const open=(list||[]).filter(x=>!x.done);
    return 'Rotina da noite, senhor. '+(open.length?'Ainda aberto na lista: '+open.map(x=>x.text).join(', ')+'. ':'Lista limpa. ')
      +'Descanse — eu fico de vigia nos lembretes.';}
  return 'Rotina da manhã. '+briefing(now,reminders,memory,notes,list);}
function proactiveSuggestions(now,reminders,list,notes){
  now=now||new Date();reminders=reminders||[];list=list||[];notes=notes||[];const out=[];const h=now.getHours();
  const soon=reminders.filter(r=>!r.done&&r.when>now.getTime()&&r.when-now.getTime()<2*3600e3).sort((a,b)=>a.when-b.when);
  if(soon.length)out.push('Lembrete próximo: '+soon[0].text+' às '+new Date(soon[0].when).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+'.');
  const open=list.filter(x=>!x.done);
  if(open.length)out.push('Você tem '+open.length+' item(ns) aberto(s) na lista. Quer que eu leia? Diga “minha lista”.');
  if(h>=5&&h<10)out.push('Bom dia, senhor. Diga “rotina da manhã” para o briefing completo.');
  if(h>=21||h<5)out.push('Já é noite, senhor. Diga “rotina da noite” para fechar o dia.');
  if(!out.length)out.push('Tudo tranquilo por aqui. Diga “briefing do dia” quando quiser o resumo.');
  return out.slice(0,3);}
function parseICS(text){
  const raw=String(text||'').replace(/\r\n[ \t]/g,'').replace(/\n[ \t]/g,'');
  const events=[];
  for(const block of raw.split(/BEGIN:VEVENT/i).slice(1)){
    const body=block.split(/END:VEVENT/i)[0];
    const get=k=>{const m=body.match(new RegExp('^'+k+'(?:;[^:]*)?:(.*)$','im'));return m?m[1].trim().replace(/\\,/g,',').replace(/\\n/gi,' '):'';};
    const title=get('SUMMARY');const startRaw=get('DTSTART');if(!title||!startRaw)continue;
    let when=null;let m=startRaw.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/);
    if(m){const d=m[7]?new Date(Date.UTC(+m[1],+m[2]-1,+m[3],+(m[4]||0),+(m[5]||0),+(m[6]||0)))
                      :new Date(+m[1],+m[2]-1,+m[3],+(m[4]||0),+(m[5]||0),+(m[6]||0));when=d.getTime();}
    if(when)events.push({title,when,location:get('LOCATION')||'',allDay:!m[4]});
  }
  return events.sort((a,b)=>a.when-b.when);}
function upcomingEvents(events,now,limit){now=now||new Date();
  return (events||[]).filter(e=>e.when>=now.getTime()-86400e3).sort((a,b)=>a.when-b.when).slice(0,limit||8);}
function validateImage(img,maxChars){
  if(!img||typeof img.data!=='string'||!img.data)return{ok:false,error:'sem imagem'};
  if(!['image/jpeg','image/png','image/webp'].includes(img.mimeType))return{ok:false,error:'formato não suportado'};
  if(img.data.length>(maxChars||1400000))return{ok:false,error:'imagem grande demais'};
  if(!/^[A-Za-z0-9+/=]+$/.test(img.data))return{ok:false,error:'imagem inválida'};
  return{ok:true};}

const api={greeting,APP_LINKS,parseOpenCommand,normalizeShortcuts,addShortcut,findShortcut,removeShortcut,routine,proactiveSuggestions,parseICS,upcomingEvents,validateImage,parseReminder,briefing,calc,normalizeMemory,addMemory,findMemory,updateMemory,removeMemory,exportMemory,memoryContext,addItem,completeItem,wantsSearch};
if(typeof module!=='undefined') module.exports=api; root.JarvisLogic=api;
})(typeof window!=='undefined'?window:globalThis);
