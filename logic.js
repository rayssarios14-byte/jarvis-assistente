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
const api={parseReminder,briefing,calc,normalizeMemory,addMemory,findMemory,updateMemory,removeMemory,exportMemory,memoryContext,addItem,completeItem,wantsSearch};
if(typeof module!=='undefined') module.exports=api; root.JarvisLogic=api;
})(typeof window!=='undefined'?window:globalThis);
