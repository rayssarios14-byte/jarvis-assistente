
// Lógica pura do Jarvis (testável em Node e no navegador)
(function(root){
function parseReminder(text, now){
  now = now || new Date();
  const t = text.toLowerCase();
  let m = t.match(/lembre-?me(?: de)? (.+?) (?:amanhã|amanha)? ?(?:às|as) (\d{1,2})(?:[:h](\d{2}))?/);
  let tomorrow=false;
  if(!m){ m=t.match(/lembre-?me(?: de)? (.+?) (amanhã|amanha)(?: (?:às|as) (\d{1,2})(?:[:h](\d{2}))?)?/); if(m){tomorrow=true; m=[m[0],m[1],m[3]||'9',m[4]];} }
  if(!m) return null;
  if(/amanh/.test(t)) tomorrow=true;
  const when=new Date(now); if(tomorrow) when.setDate(when.getDate()+1);
  when.setHours(+m[2], +(m[3]||0), 0, 0);
  if(!tomorrow && when<=now) when.setDate(when.getDate()+1);
  return {text:m[1].trim(), when:when.getTime()};
}
function briefing(now, reminders, memory){
  now=now||new Date(); reminders=reminders||[]; memory=memory||[];
  const h=now.getHours(), greet=h<12?'Bom dia':h<18?'Boa tarde':'Boa noite';
  const today=reminders.filter(r=>new Date(r.when).toDateString()===now.toDateString()&&!r.done);
  let s=greet+'. Hoje é '+now.toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'})+', agora são '+now.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})+'. ';
  s+= today.length? 'Você tem '+today.length+' lembrete(s) hoje: '+today.map(r=>r.text+' às '+new Date(r.when).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})).join('; ')+'. '
                  : 'Nenhum lembrete para hoje. ';
  if(memory.length) s+='Na memória tenho '+memory.length+' item(ns) guardado(s).';
  return s;
}
function calc(expr){
  let e=expr.replace(/,/g,'.').replace(/[x×]/g,'*').replace(/(\d+(?:\.\d+)?)\s*%\s*de\s*(\d+(?:\.\d+)?)/g,'($1/100*$2)');
  if(!/^[\d\s+\-*/().]+$/.test(e)) throw new Error('expr');
  return Function('"use strict";return('+e+')')();
}
const api={parseReminder,briefing,calc};
if(typeof module!=='undefined') module.exports=api; root.JarvisLogic=api;
})(typeof window!=='undefined'?window:globalThis);
