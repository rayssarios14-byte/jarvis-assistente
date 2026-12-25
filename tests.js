const assert=require('assert');const L=require('./logic.js');
const now=new Date('2026-12-25T10:00:00');
let r=L.parseReminder('lembre-me de ligar para o pastor amanhã às 9h',now);
assert(r&&r.text.includes('ligar'));assert.strictEqual(new Date(r.when).getDate(),26);assert.strictEqual(new Date(r.when).getHours(),9);
r=L.parseReminder('lembre-me de orar às 8h',now);assert.strictEqual(new Date(r.when).getDate(),26);
assert.strictEqual(L.parseReminder('que horas são',now),null);
assert.strictEqual(L.calc('15% de 200'),30);assert.strictEqual(L.calc('2 x 3 + 4'),10);
assert.throws(()=>L.calc('alert(1)'));
// memória estruturada: migração, add, dedupe, corrigir, apagar, exportar, contexto
let mem=L.normalizeMemory(['meu nome é Márcio']);
assert.strictEqual(mem[0].text,'meu nome é Márcio');assert(mem[0].id&&mem[0].created);
mem=L.addMemory(mem,'moro em Rio Largo');mem=L.addMemory(mem,'moro em Rio Largo');
assert.strictEqual(mem.length,2);
let up=L.updateMemory(mem,'Rio Largo','moro em Lourenço, Rio Largo');
assert(up.changed&&up.changed.text.includes('Lourenço'));
assert.strictEqual(L.updateMemory(mem,'nada a ver xyz','x').changed,null);
let rm=L.removeMemory(up.mem,'meu nome');assert(rm.removed&&rm.mem.length===1);
assert.strictEqual(L.removeMemory(rm.mem,'inexistente qqq').removed,null);
const exp=JSON.parse(L.exportMemory(rm.mem));assert.strictEqual(exp.memory.length,1);
assert.deepStrictEqual(L.memoryContext(rm.mem),['moro em Lourenço, Rio Largo']);
// notas/lista
let todo=L.addItem([],'comprar leite');todo=L.addItem(todo,'ligar pastor');
let done=L.completeItem(todo,'leite');assert(done.changed&&done.list[0].done);
assert.strictEqual(L.completeItem(todo,'nada').changed,null);
// briefing melhorado
const b=L.briefing(now,[{text:'culto',when:new Date('2026-12-25T19:30:00').getTime(),done:false}],mem,[{text:'nota'}],todo);
assert(b.includes('Bom dia')&&b.includes('culto')&&b.includes('Lista aberta')&&b.includes('nota'));
const b2=L.briefing(now,[{text:'reunião',when:new Date('2026-12-27T09:00:00').getTime(),done:false}],[],[],[]);
assert(b2.includes('Próximo')&&b2.includes('reunião'));
// pesquisa intent
assert(L.wantsSearch('pesquise a cotação do dólar'));assert(!L.wantsSearch('que horas são'));
console.log('tests OK');
