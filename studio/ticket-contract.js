'use strict';
// Общий контракт редактора, модели и локального потребителя.
const ticketLab=(()=>{
 const topic='club.tickets.v1';
 const fields=['eventId','type','ticketId','member','lesson','version','zone'];
 const ticketId=/^T[0-9A-Z-]{1,23}$/;
 const object=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
 function validate(packet){
  if(!object(packet)||Object.keys(packet).sort().join(',')!=='key,value')return ['Передай объект из двух полей key и value.'];
  const {key,value:v}=packet;
  if(!object(v))return ['Value должен быть объектом JSON. Убери внешние кавычки или скобки массива.'];
  const problems=[];
  if(Object.keys(v).some(k=>!fields.includes(k)))problems.push('Есть лишние поля. Допустимы только '+fields.join(', ')+'. Не присылай имена, телефоны и секреты.');
  if(typeof v.ticketId!=='string'||!ticketId.test(v.ticketId))problems.push('ticketId — строка из 2–24 символов. Начни с T, дальше используй заглавные латинские буквы, цифры и дефис.');
  if(!key||key!==v.ticketId)problems.push('Key должен совпасть с ticketId. Выпуск и отмена одного билета должны идти по одному маршруту.');
  if(typeof v.eventId!=='string'||!/^evt-[A-Za-z0-9-]{1,48}$/.test(v.eventId))problems.push('eventId — строка вида evt-101. Для нового факта нужен новый номер, для повтора оставь прежний.');
  if(!['TicketIssued','TicketCancelled'].includes(v.type))problems.push('type — TicketIssued для выпуска или TicketCancelled для отмены.');
  if(!['A42','B07'].includes(v.member))problems.push('member — строка A42 для Анны или B07 для Бориса.');
  if(v.lesson!=='Y7')problems.push('lesson — строка Y7. В учебной смене доступна йога.');
  if(v.version!==1)problems.push('version — число 1 без кавычек. Это версия договора о полях.');
  if(v.zone!==undefined&&!['A','B'].includes(v.zone))problems.push('Дополнительное поле zone — строка A или B. Его можно убрать.');
  return problems;
 }
 function createGate(){
  const tickets=new Map(),seen=new Map();
  function apply({value:v}){
   const fingerprint=JSON.stringify(fields.map(k=>v[k]));
   if(seen.has(v.eventId))return seen.get(v.eventId)===fingerprint?'duplicate':'conflict';
   seen.set(v.eventId,fingerprint);
   const old=tickets.get(v.ticketId);
   if(old&&old.member!==v.member)return 'owner';
   if(v.type==='TicketCancelled'){
    if(!old||!old.active)return 'missing';
    tickets.set(v.ticketId,{...old,active:false});
    return 'cancelled';
   }
   if(old)return 'exists';
   tickets.set(v.ticketId,{ticketId:v.ticketId,member:v.member,lesson:v.lesson,zone:v.zone||'A',active:true});
   return 'issued';
  }
  return {apply,lookup:key=>tickets.get(key)||null};
 }
 const messages={
  sent:'Kafka подтвердила запись. Доступ пока не менялся.',
  issued:'Билет выпущен. Турникет разрешает вход.',
  duplicate:'Повтор того же eventId. Второй билет не выпущен.',
  conflict:'С этим eventId уже пришли другие данные. Изменение отклонено.',
  owner:'Билет принадлежит другому участнику. Доступ не изменён.',
  missing:'Нет активного билета для отмены. Выпусти новый билет с новым eventId.',
  exists:'Такой билет уже выпускали. Для новой покупки нужен новый ticketId.',
  cancelled:'Билет отменён. Турникет больше не пропускает по нему.',
  invalid:'Сообщение из Kafka нарушает контракт. Пропущено без выдачи билета.'
 };
 return {topic,validate,createGate,messages,ticketId};
})();
if(typeof module!=='undefined')module.exports=ticketLab;
