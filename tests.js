
const assert=require('assert');const L=require('./logic.js');
const now=new Date('2026-12-25T10:00:00');
let r=L.parseReminder('lembre-me de ligar para o pastor amanhã às 9h',now);
assert(r&&r.text.includes('ligar'));assert.strictEqual(new Date(r.when).getDate(),26);assert.strictEqual(new Date(r.when).getHours(),9);
r=L.parseReminder('lembre-me de orar às 8h',now);assert.strictEqual(new Date(r.when).getDate(),26); // já passou -> amanhã
assert.strictEqual(L.parseReminder('que horas são',now),null);
assert.strictEqual(L.calc('15% de 200'),30);assert.strictEqual(L.calc('2 x 3 + 4'),10);
assert.throws(()=>L.calc('alert(1)'));
const b=L.briefing(now,[{text:'culto',when:new Date('2026-12-25T19:30:00').getTime(),done:false}],['nome']);
assert(b.includes('Bom dia')&&b.includes('culto'));
console.log('tests OK');
