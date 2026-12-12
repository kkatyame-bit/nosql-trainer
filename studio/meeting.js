'use strict';
// Один учебный компьютер, одна демонстрация за раз. Серверу не нужен ключ 2ГИС.
const crypto=require('node:crypto');
const {Kafka,logLevel}=require('kafkajs');
const kafka=new Kafka({brokers:['kafka:9092'],clientId:'festival-screen',logLevel:logLevel.NOTHING,retry:{retries:2},requestTimeout:6000});
const topic='club.meetings.v1';
const uid=()=>crypto.randomBytes(7).toString('hex');
let card=null,run=null,busy=false,reader=null,expiry;
const logs=[];
const status=()=>({card,run,busy,logs});
const log=(who,message)=>{
 const entry={at:new Date().toISOString(),who,message,eventId:run.event.eventId};
 logs.push(entry);if(logs.length>60)logs.shift();
 console.log('[meeting]',JSON.stringify(entry));
};
const shape=(o,names)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join('|')===names;
const safeId=v=>typeof v==='string'&&/^[\w.-]{1,120}$/.test(v);
const text=v=>typeof v==='string'&&v.length<=250&&!/[\u0000-\u001f]|[{}]|(?:key|token)=/i.test(v);
const coord=(v,m)=>Number.isFinite(v)&&Math.abs(v)<=m;
const amount=v=>Number.isFinite(v)&&v>=0&&v<1e8;
function validCard(body){
 if(!shape(body,'place|route'))return false;
 const {place:p,route:r}=body;
 return shape(p,'address|id|lat|lon|name')&&safeId(p.id)&&text(p.name)&&!!p.name.trim()&&text(p.address)
  &&coord(p.lon,180)&&coord(p.lat,90)&&(r===null||shape(r,'meters|seconds')&&amount(r.meters)&&amount(r.seconds))
}
async function disconnect(){
 clearTimeout(expiry);const old=reader;reader=null;
 if(old)await old.disconnect().catch(()=>{});
}
function expireLater(){
 clearTimeout(expiry);
 expiry=setTimeout(async()=>{
  if(busy){expireLater();return}
  if(!reader)return;
  log('consumer','Пауза 5 минут. Читатель отключён. Перед фиксацией прочитай событие ещё раз.');
  run.ready=false;await disconnect()
 },300000);expiry.unref();
}
async function inspect(admin){
 const rows=await admin.fetchTopicOffsets(topic);
 const saved=await admin.fetchOffsets({groupId:run.group,topics:[topic]});
 const index=new Map((saved[0]?.partitions||[]).map(p=>[p.partition,String(p.offset)]));
 run.partitions=rows.map(({partition,high,low,offset})=>{
  const raw=index.get(partition),end=String(high??offset),position=!raw||raw==='-1'?null:raw;
  return {partition,low:String(low),end,position,lag:position===null?null:String(BigInt(end)-BigInt(position))}
 }).sort((a,b)=>a.partition-b.partition);
 return run.partitions.find(p=>p.partition===run.partition)
}
async function publish(admin,placeId,source){
 await disconnect();
 await admin.createTopics({topics:[{topic,numPartitions:3,replicationFactor:1}],waitForLeaders:true});
 const producer=kafka.producer(),stamp=uid();
 const event={eventId:'meet-'+stamp,type:'MeetingPointSelected',member:'A42',placeId,source};
 run={topic,group:'meeting-ui-'+stamp,event,reads:0,ready:false,committed:false,partitions:[]};
 log('producer','Отправляем событие с ключом '+event.member);
 try{
  await producer.connect();
  const [record]=await producer.send({topic,acks:-1,messages:[{key:event.member,value:JSON.stringify(event)}]});
  run.partition=record.partition;run.offset=String(record.baseOffset);
  log('broker','Получено подтверждение записи P'+run.partition+' / offset '+run.offset);
 }finally{await producer.disconnect()}
 await inspect(admin)
}
async function read(admin){
 await disconnect();
 run.ready=false;
 const c=kafka.consumer({groupId:run.group,maxWaitTimeInMs:250});
 reader=c;
 let timer;
 try{
  await c.connect();await c.subscribe({topic,fromBeginning:true});
  let resolve;
  const found=new Promise(r=>{resolve=r});
  await c.run({autoCommit:false,eachMessage:async({partition,message})=>{
   if(partition!==run.partition||message.offset!==run.offset)return;
   if(message.key?.toString()!==run.event.member)return;
   let event;try{event=JSON.parse(message.value.toString())}catch{return}
   if(event.eventId===run.event.eventId&&event.placeId===run.event.placeId)resolve(event)
  }});
  const result=await Promise.race([found,new Promise(r=>{timer=setTimeout(()=>r(null),10000)})]);
  if(!result)throw Error('record missing');
  run.received=result;
  const row=await inspect(admin);
  run.ready=true;run.reads++;
  log('consumer','Чтение № '+run.reads+' · P'+run.partition+' / offset '+run.offset+' · позиция группы '+(row.position??'ещё не сохранена'));
  expireLater()
 }catch(err){await disconnect();throw err}finally{clearTimeout(timer)}
}
async function commit(admin){
 const offset=String(BigInt(run.offset)+1n);
 await reader.commitOffsets([{topic,partition:run.partition,offset}]);
 const row=await inspect(admin);
 if(row.position!==offset)throw Error('commit not confirmed');
 run.committed=true;run.ready=false;
 log('commit','Kafka подтвердила позицию '+row.position+' для P'+run.partition+' · lag '+row.lag);
 await disconnect()
}
function local(req){
 const allowed=['127.0.0.1:18580','localhost:18580'];
 return allowed.includes(req.headers.host)&&(!req.headers.origin||req.headers.origin==='http://'+req.headers.host)
}
exports.handle=async(req,send,path,body)=>{
 if(!local(req))return send(403,{error:'Открой локальную страницу стенда.'});
 if(path==='/meeting/state'&&req.method==='GET')return send(200,status());
 if(path==='/api/meeting'&&req.method==='POST'){
  if(!validCard(body))return send(422,{error:'Проверь поля place и route. Сервер принимает только данные карточки без ключей.'});
  card={...body,revision:uid(),at:new Date().toISOString()};
  return send(200,{revision:card.revision,placeId:card.place.id,hasRoute:card.route!==null})
 }
 if(path!=='/meeting/kafka'||req.method!=='POST')return send(404,{error:'Нет такой операции.'});
 if(busy)return send(409,{error:'Дождись завершения текущего действия.'});
 const {action,eventId,source,placeId,revision}=body;
 if(!['send','read','commit'].includes(action))return send(400,{error:'Неизвестное действие.'});
 if(action==='send'){
  if(!safeId(placeId)||!['demo','manual','postman'].includes(source))return send(422,{error:'Проверь выбранный филиал.'});
  if(source==='postman'&&(!card||card.revision!==revision||card.place.id!==placeId))return send(409,{error:'Изменилась карточка. Обнови экран.'})
 }else{
  if(!run||eventId!==run.event.eventId||!run.offset||run.committed)return send(409,{error:'Выбери актуальную запись до фиксации позиции.'});
  if(action==='commit'&&(!reader||!run.ready))return send(409,{error:'Сначала прочитай сообщение.'})
 }
 busy=true;
 const admin=kafka.admin();
 try{
  await admin.connect();
  if(action==='send')await publish(admin,placeId,source);
  else if(action==='read')await read(admin);
  else await commit(admin)
 }catch(err){
  console.warn('[meeting]',action,err.name);
  return send(503,{error:'Операция не подтверждена. Проверь запуск full.cmd и журнал web. Обнови страницу перед повтором.'})
 }finally{await admin.disconnect().catch(()=>{});busy=false}
 return send(200,status())
};
