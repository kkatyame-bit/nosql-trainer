'use strict';
const http=require('node:http'),fs=require('node:fs'),crypto=require('node:crypto');
const meeting=require('./meeting');
const tickets=require('./tickets');
const design=require('./design');
const {WebSocketServer}=require('ws'),{buildSchema,graphql}=require('graphql');
const {Kafka,logLevel}=require('kafkajs'),amqp=require('amqplib');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const id=()=>crypto.randomBytes(6).toString('hex');
const store=new Map(),api='http://127.0.0.1:8080';
const schema=buildSchema('type Session { id: ID!, name: String!, seats: Int! } type Query { session: Session! }');
const sample={session:{id:'Y7',name:'Йога',seats:1}};
const active=new Set();
async function rabbit(action,sale){
 const conn=await amqp.connect('amqp://studio:local_studio_only@rabbit:5672',{timeout:3500});
 conn.on('error',()=>{});
 try{
  const c=await conn.createConfirmChannel();c.on('error',()=>{});
  const dead=(await c.assertQueue('',{exclusive:true})).queue;
  const q=(await c.assertQueue('',{exclusive:true,deadLetterExchange:'',deadLetterRoutingKey:dead})).queue;
  const pass=sale||{eventId:'ticket-'+id(),member:'A42',lesson:'Y7'};
  c.sendToQueue(q,Buffer.from(JSON.stringify(pass)));await c.waitForConfirms();
  const log=['Подтверждена публикация '+pass.eventId];
  const msg=await c.get(q,{noAck:false});
  log.push('Получили '+JSON.parse(msg.content).eventId+' · redelivered='+msg.fields.redelivered);
  let payload=JSON.parse(msg.content),repeat=false;
  if(action==='retry'){
   c.nack(msg,false,true);const second=await c.get(q,{noAck:false});
   log.push('NACK с возвратом → '+JSON.parse(second.content).eventId+' · redelivered='+second.fields.redelivered);
   const next=JSON.parse(second.content);
   repeat=second.fields.redelivered&&next.eventId===payload.eventId;
   payload=next;c.ack(second);
  }else if(action==='dead'){
   c.reject(msg,false);log.push('Отказ без возврата. Проверяем отдельную очередь ошибок.');
   let bad;
   for(let j=0;j<20&&!bad;j++){bad=await c.get(dead,{noAck:false});if(!bad)await wait(80)}
   if(!bad)throw Error('DLQ');
   log.push('DLQ · '+JSON.parse(bad.content).eventId+' · '+bad.properties.headers['x-death'][0].reason);
   c.ack(bad);
  }else c.ack(msg);
  log.push('После ACK в рабочей очереди готово сообщений · '+(await c.checkQueue(q)).messageCount);
  return {source:'RabbitMQ · AMQP',log,payload,repeat};
 }finally{await conn.close()}
}
async function kafkaRun(action,sale){
 const kafka=new Kafka({brokers:['kafka:9092'],clientId:'club',logLevel:logLevel.NOTHING,retry:{retries:2},requestTimeout:6000});
 const topic=sale?'club.tour.v1':'club.visits.v1',admin=kafka.admin(),producer=kafka.producer(),stamp=id();
 const groupId='club-training-'+stamp;
 const consumer=kafka.consumer({groupId,maxWaitTimeInMs:250});
 try{
  await admin.connect();
  await admin.createTopics({topics:[{topic,numPartitions:3,replicationFactor:1}],waitForLeaders:true});
  await producer.connect();
  const messages=sale?[{key:sale.ticket,value:sale.booking}]:['A42','B07','A42'].map((key,i)=>({key,value:stamp+'-'+(i+1)}));
  await producer.send({topic,messages,acks:-1});
  await consumer.connect();await consumer.subscribe({topic,fromBeginning:true});
  const found=[];let resolve;
  const done=new Promise(r=>{resolve=r});
  await consumer.run({autoCommit:false,eachMessage:async({partition,message})=>{
   const value=message.value.toString();
   if(sale?value===sale.booking:value.startsWith(stamp)){
    found.push({key:message.key.toString(),partition,offset:message.offset,value});
    if(found.length===messages.length)resolve();
   }
  }});
  await Promise.race([done,wait(10000)]);
  if(found.length!==messages.length)throw Error('timeout');
  const offsets=new Map();
  for(const row of found)offsets.set(row.partition,String(BigInt(row.offset)+1n));
  const log=found.map(x=>x.key+' · '+x.value+' · P'+x.partition+' / offset '+x.offset);
  let checked=false;
  if(action==='commit'){
   await consumer.commitOffsets([...offsets].map(([partition,offset])=>({topic,partition,offset})));
   const saved=(await admin.fetchOffsets({groupId,topics:[topic]}))[0].partitions;
   checked=[...offsets].every(([partition,v])=>saved.some(p=>p.partition===partition&&String(p.offset)===v));
   for(const p of saved)if(offsets.has(p.partition))log.push('Зафиксирована следующая позиция P'+p.partition+' → '+p.offset);
  }else log.push('Группа не фиксировала позиции. При повторном запуске без сохранённого смещения возможен повтор.');
  return {source:'Apache Kafka · '+topic,groupId,log,records:found,checked};
 }finally{
  await Promise.allSettled([consumer.disconnect(),producer.disconnect(),admin.disconnect()]);
 }
}
const internal=http.createServer((req,res)=>{
 if(req.url==='/down'){res.writeHead(503);return res.end('unavailable')}
 if(req.url==='/notify'&&req.method==='POST'){res.writeHead(204);return res.end()}
 res.setHeader('content-type','application/json');res.end(JSON.stringify(sample.session))
});
internal.listen(8090,'127.0.0.1');
// Учебный прогон имеет собственные номера. Успех фиксируем только после чтения из брокеров.
async function walkthrough(retry){
 const token='tour-'+id();
 const reserve=()=>fetch(api+'/bookings',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':token},body:JSON.stringify({member:'A42',lesson:'Y7'}),signal:AbortSignal.timeout(3000)});
 const first=await reserve(),booking=await first.json();
 const second=await reserve(),again=await second.json();
 if(first.status!==201||second.status!==200||!again.replay||again.id!==booking.id)throw Error('replay');
 const sale={member:booking.member,lesson:booking.lesson,booking:booking.id,ref:booking.id+'-1',payment:'P-'+id(),eventId:'E-'+id(),ticket:'T-'+id()};
 const delivery=await rabbit(retry?'retry':'ack',sale);
 if(delivery.payload?.booking!==sale.booking||delivery.payload.eventId!==sale.eventId||retry&&!delivery.repeat)throw Error('delivery');
 const visit=await kafkaRun('commit',delivery.payload);
 if(!visit.checked||visit.records[0].key!==sale.ticket||visit.records[0].value!==sale.booking)throw Error('visit');
 return {sale,token,logs:[['POST /bookings · '+first.status+' → '+booking.id,'Повтор · '+second.status+' → '+again.id],delivery.log,visit.log],group:visit.groupId,record:visit.records[0],repeat:delivery.repeat};
}
async function demo(type,action){
 if(type==='tour')return walkthrough(action==='retry');
 if(type==='rabbit')return rabbit(action);
 if(type==='kafka')return kafkaRun(action);
 if(type==='hook'){
  const r=await fetch('http://127.0.0.1:8090/notify',{method:'POST',body:JSON.stringify({eventId:'e42',paid:true})});
  return {source:'HTTP · два локальных обработчика',log:['Оплата прошла → POST /notify', 'Ответ партнёра · '+r.status]};
 }
 if(type==='path'){
  let blocked=false;
  const log=[];
  for(let i=1;i<=5;i++){
   if(blocked){log.push(i+' · вызов пропущен, сохранённый каталог, без продажи');continue}
   const r=await fetch('http://127.0.0.1:8090/'+(action==='normal'?'ok':'down'));
   log.push(i+' · GET каталог → '+r.status+(r.ok?' · '+(await r.json()).name:''));
   if(!r.ok&&action==='cut'&&i===2)blocked=true;
  }
  return {source:'HTTP · пять настоящих обращений к обработчику витрины',log};
 }
}
const server=http.createServer(async(req,res)=>{
 const send=(n,data,format='application/json')=>{res.writeHead(n,{'Content-Type':format+'; charset=utf-8','Cache-Control':'no-store'});res.end(format==='application/json'?JSON.stringify(data):data)};
 try{
  const url=new URL(req.url,api);
  const p=url.pathname;
  if(req.method==='GET'){
   if(p==='/'||p==='/studio/'||p==='/studio/index.html')return send(200,fs.readFileSync('index.html'),'text/html');
   if(p==='/api/tickets')return await tickets.handle(req,send,url);
   if(p==='/design/workshop.html')return send(200,fs.readFileSync('/course'+p),'text/html');
   if(p==='/brokers/producer.html')return send(200,fs.readFileSync('/course'+p),'text/html');
   if(p==='/brokers/kafka.postman_collection.json'){
    res.setHeader('Content-Disposition','attachment; filename="kafka.postman_collection.json"');
    return send(200,JSON.parse(fs.readFileSync('/course'+p,'utf8')))
   }
   if(p==='/integrations/meeting.html')return send(200,fs.readFileSync('/course'+p),'text/html');
   if(p==='/meeting/state')return await meeting.handle(req,send,p);
   if(p==='/integrations/2gis.html')return send(200,fs.readFileSync('/course'+p),'text/html');
   if(p==='/integrations/2gis.postman_collection.json'){
    res.setHeader('Content-Disposition','attachment; filename="2gis.postman_collection.json"');
    return send(200,JSON.parse(fs.readFileSync('/course'+p,'utf8')))
   }
   if(/^\/(integrations|brokers|design)\/(index\.html|task\.md|workbook\.pdf)?$/.test(p)){
    const path='/course'+p+(p.endsWith('/')?'index.html':'');
    return send(200,fs.readFileSync(path),path.endsWith('.pdf')?'application/pdf':path.endsWith('.md')?'text/plain':'text/html')
   }
   if(p==='/sessions/Y7')return send(200,sample.session);
   if(p==='/events'){
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache'});
    for(const [i,s] of ['received','checked','ready'].entries()){res.write('id: '+(i+1)+'\ndata: '+s+'\n\n');await wait(300)}
    res.end();return
   }
   return send(404,{error:'Маршрут не найден'})
  }
  if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'Нужен application/json'});
  let raw='';req.setEncoding('utf8');for await(const chunk of req){raw+=chunk;if(raw.length>4096)return send(413,{error:'Слишком большой запрос'})}
  let body;try{body=JSON.parse(raw)}catch{return send(400,{error:'Некорректный JSON'})}
  if(!body||typeof body!=='object')return send(400,{error:'Нужен объект'});
  if(p==='/api/design/run')return await design.handle(req,send,body);
  if(p.startsWith('/api/tickets/'))return await tickets.handle(req,send,url,body);
  if(p==='/api/meeting'||p==='/meeting/kafka')return await meeting.handle(req,send,p,body);
  if(p==='/bookings'){
   const token=req.headers['idempotency-key'];
   if(!token||!/^[-a-zA-Z0-9]{1,60}$/.test(token))return send(400,{error:'Нужен Idempotency-Key'});
   if(body.lesson!=='Y7'||!['A42','B07'].includes(body.member)||Object.keys(body).length!==2)return send(422,{error:'Разрешены поля lesson=Y7 и member=A42 или B07'});
   const last=store.get(token);
   if(last)return last.member===body.member?send(200,{...last,replay:true}):send(409,{error:'Ключ использован с другим телом'});
   const result={id:'R-'+id(),...body};store.set(token,result);
   if(store.size>500)store.delete(store.keys().next().value);
   return send(201,result)
  }
  if(p==='/graphql'){
   if(typeof body.query!=='string'||body.query.length>220)return send(400,{error:'Проверь запрос'});
   const result=await graphql({schema,source:body.query,rootValue:sample});
   return send(200,result)
  }
  const opts={tour:['retry','ack'],rabbit:['ack','retry','dead'],kafka:['read','commit'],hook:['send'],path:['normal','down','cut']};
  const {type,action}=body;
  if(p!=='/demo'||!Object.hasOwn(opts,type)||!opts[type].includes(action))return send(400,{error:'Выбери опыт из списка'});
  if(active.has(type))return send(409,{error:'Опыт уже запущен. Повтори через несколько секунд.'});
  active.add(type);
  try{return send(200,await demo(type,action))}finally{active.delete(type)}
 }catch{return send(503,{error:'Сервис пока недоступен. Для брокеров запусти full.cmd, дождись старта и повтори.'})}
});
const ws=new WebSocketServer({server,path:'/chat',maxPayload:1000});
ws.on('connection',client=>{
 client.on('error',()=>{});
 client.on('message',data=>client.send('Клуб получил · '+data.toString().slice(0,100)));
});
server.listen(8080);
