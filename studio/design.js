'use strict';
// Конечный набор локальных узлов. Страница задаёт границы, адреса выбирает только сервер.
const http=require('node:http');
const {randomBytes}=require('node:crypto');
const {Kafka,logLevel}=require('kafkajs');
const topic='club.architecture.v1';
const names=['Витрина','Бронь','Оплата','Билеты'];
let busy=false;
function valid(b){
 return Object.keys(b).sort().join(',')==='dedup,delivery,incident,units'&&
  Array.isArray(b.units)&&b.units.length===4&&b.units.every(i=>[0,1,2,3].includes(i))&&
  [0,1,2].includes(b.delivery)&&[0,1,2].includes(b.incident)&&[0,1].includes(b.dedup)
}
async function viaBroker(event,n,consume,log){
 const kafka=new Kafka({brokers:['kafka:9092'],clientId:'festival-architecture',logLevel:logLevel.NOTHING,retry:{retries:2},requestTimeout:5000});
 const admin=kafka.admin(),producer=kafka.producer(),consumer=kafka.consumer({groupId:'design-'+event.eventId,maxWaitTimeInMs:250});
 const records=[],seen=new Set();
 let timer;
 try{
  await admin.connect();
  await admin.createTopics({topics:[{topic,numPartitions:3,replicationFactor:1}],waitForLeaders:true});
  await producer.connect();
  for(let i=0;i<n;i++){
   const [ack]=await producer.send({topic,acks:-1,messages:[{key:event.booking,value:JSON.stringify(event)}]});
   const address='P'+ack.partition+' / '+ack.baseOffset;
   log.push('Kafka приняла '+event.eventId+' · '+address);
   records.push(address);
  }
  await consumer.connect();
  await consumer.subscribe({topic,fromBeginning:true});
  let finish;
  const done=new Promise(resolve=>{finish=resolve});
  await consumer.run({autoCommit:false,eachMessage:async({partition,message})=>{
   const address='P'+partition+' / '+message.offset;
   if(!records.includes(address)||seen.has(address)||message.key?.toString()!==event.booking)return;
   if(message.value?.toString()!==JSON.stringify(event))return;
   seen.add(address);log.push('Прочитано из Kafka · '+address);consume();
   if(seen.size===records.length)finish()
  }});
  await Promise.race([done,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('reader timeout')),12000)})]);
  return records;
 }finally{
  clearTimeout(timer);
  await Promise.allSettled([consumer.disconnect(),producer.disconnect(),admin.disconnect()])
 }
}
async function run({units,delivery,incident,dedup}){
 const stamp=randomBytes(5).toString('hex'),secret=randomBytes(16).toString('hex');
 const event={eventId:'E-'+stamp,booking:'R-'+stamp,payment:'P-'+stamp,type:'PaymentConfirmed',member:'A42',lesson:'Y7'};
 const servers=new Map(),log=[],tickets=[],transfers=[];
 let calls=0,received=0,payment;
 function apply(i){
  if(i===0)log.push('Витрина · Анна выбрала Y7');
  if(i===1)log.push('Бронь · '+event.booking);
  if(i===2){
   payment={id:event.payment,outbox:delivery===2?event:null};
   log.push('Учебное списание · '+payment.id+(payment.outbox?' · сохранено вместе с '+event.eventId:''));
  }
  if(i===3){
   received++;
   if(dedup&&tickets.length)log.push('Повтор '+event.eventId+' · оставляем прежний билет');
   else{tickets.push('T-'+stamp+'-'+received);log.push('Выпущен '+tickets.at(-1))}
  }
 }
 async function start(unit){
  const server=http.createServer((req,res)=>{
   const i=names.findIndex((_,j)=>req.url==='/step/'+j);
   if(req.method!=='POST'||req.headers['x-run']!==secret||units[i]!==unit){res.writeHead(400);return res.end()}
   let raw='';req.setEncoding('utf8');
   req.on('data',s=>{if(raw.length<1000)raw+=s});
   req.on('end',()=>{
    if(raw!==JSON.stringify({ref:stamp,step:i})){res.writeHead(400);return res.end()}
    apply(i);res.writeHead(200,{'Connection':'close'});res.end('ok')
   })
  });
  servers.set(unit,server);
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
 }
 async function hop(i){
  const same=units[i-1]===units[i],from=names[i-1],to=names[i];
  if(same){log.push(from+' → '+to+' · вызов функции');apply(i);transfers.push('Внутри');return}
  const url='http://127.0.0.1:'+servers.get(units[i]).address().port+'/step/'+i;
  calls++;
  const response=await fetch(url,{method:'POST',headers:{'x-run':secret,'content-type':'application/json'},body:JSON.stringify({ref:stamp,step:i}),signal:AbortSignal.timeout(3000)});
  if(!response.ok||await response.text()!=='ok')throw Error('hop failed');
  log.push(from+' → '+to+' · HTTP '+response.status);transfers.push('HTTP')
 }
 try{
  for(const unit of new Set(units))await start(unit);
  apply(0);await hop(1);await hop(2);
  if(incident===1)log.push('Модель сбоя перед отправкой · проверяем список неотправленных событий');
  const pending=incident===1?payment.outbox:event;
  const attempts=incident===2?2:1;
  let records=[];
  if(!pending)log.push('Нет задания на доставку. Вызова получателя не было.');
  else{
   if(incident===2)log.push('Модель потери ответа · повторяем с тем же eventId');
   if(delivery)records=await viaBroker(pending,attempts,()=>apply(3),log);
   else for(let j=0;j<attempts;j++)await hop(3);
  }
  console.log('[architecture]',event.eventId,JSON.stringify({calls,records,tickets}));
  return {event,calls,received,transfers,records,tickets,log,topic,services:servers.size};
 }finally{
  await Promise.all([...servers.values()].map(s=>new Promise(resolve=>{s.close(resolve);s.closeAllConnections()})))
 }
}
exports.handle=async(req,send,body)=>{
 const host=req.headers.host;
 if(!['127.0.0.1:18580','localhost:18580'].includes(host)||req.headers.origin!=='http://'+host)return send(403,{error:'Запусти опыт с локальной страницы.'});
 if(!valid(body))return send(422,{error:'Проверь четыре назначения, связь и условие опыта.'});
 if(busy)return send(409,{error:'Предыдущий опыт ещё выполняется.'});
 busy=true;
 try{return send(200,await run(body))}
 catch(e){console.warn('[architecture]',e.name);return send(503,{error:'Опыт не подтверждён. Для Kafka запусти full.cmd, проверь журнал web и повтори после готовности брокера.'})}
 finally{busy=false}
};
