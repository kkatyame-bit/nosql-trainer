'use strict';
const {Kafka,logLevel}=require('kafkajs');
const {randomBytes}=require('node:crypto');
const {topic,validate,createGate,ticketId}=require('./ticket-contract');
const kafka=new Kafka({brokers:['kafka:9092'],clientId:'ticket-workshop',logLevel:logLevel.NOTHING,retry:{retries:2},requestTimeout:5500});
const group='turnstile-'+randomBytes(5).toString('hex');
const gate=createGate(),journal=[];
let busy=false,revision=0,partitions=[],lastKey='';
const snapshot=key=>({topic,group,revision,partitions,journal,busy,pass:gate.lookup(key||lastKey),lastKey});
function record(item){
 const row={...item,at:new Date().toISOString()};
 journal.unshift(row);if(journal.length>40)journal.pop();
 revision++;
 if(item.key)lastKey=item.key;
 console.log('[tickets]',JSON.stringify({result:row.result,key:row.key,eventId:row.value?.eventId,partition:row.partition,offset:row.offset,group}));
 return row;
}
async function inspect(admin){
 const ends=await admin.fetchTopicOffsets(topic);
 const saved=await admin.fetchOffsets({groupId:group,topics:[topic]});
 const positions=new Map((saved[0]?.partitions||[]).map(p=>[p.partition,String(p.offset)]));
 partitions=ends.map(({partition,high,offset,low})=>{
  const raw=positions.get(partition),end=String(high??offset),position=!raw||raw==='-1'?null:raw;
  const start=position===null||BigInt(position)<BigInt(low)?String(low):position;
  return {partition,end,position,start,pending:String(BigInt(end)-BigInt(start))};
 }).sort((a,b)=>a.partition-b.partition);
}
async function publish(packet){
 const producer=kafka.producer();
 try{
  await producer.connect();
  const [ack]=await producer.send({topic,acks:-1,messages:[{key:packet.key,value:JSON.stringify(packet.value)}]});
  return record({...packet,partition:ack.partition,offset:String(ack.baseOffset),result:'sent'});
 }finally{await producer.disconnect().catch(()=>{})}
}
// Обрабатываем только хвост, существовавший в момент нажатия кнопки.
// Для других групп записи остаются в Kafka. Отдельная группа на запуск web.
async function read(){
 const targets=new Map(partitions.filter(p=>BigInt(p.pending)>0n).map(p=>[p.partition,BigInt(p.end)]));
 if(!targets.size)return [];
 const consumer=kafka.consumer({groupId:group,maxWaitTimeInMs:250});
 const results=[];
 let timer,finish,fail;
 try{
  await consumer.connect();
  await consumer.subscribe({topic,fromBeginning:true});
  const done=new Promise((resolve,reject)=>{finish=resolve;fail=reject});
  const startup=consumer.run({autoCommit:false,eachMessage:async({partition,message})=>{
   const end=targets.get(partition);
   if(end===undefined||BigInt(message.offset)>=end)return;
   try{
    let value;
    if(message.value&&message.value.length<=4096){
     try{value=JSON.parse(message.value.toString())}catch{}
    }
    const packet={key:message.key?.toString(),value};
    const valid=!validate(packet).length;
    const result=valid?gate.apply(packet):'invalid';
    const offset=message.offset,next=BigInt(offset)+1n;
    await consumer.commitOffsets([{topic,partition,offset:String(next)}]);
    const entry=record({...(valid?packet:{}),partition,offset,result});
    results.push(entry);
    if(next>=end)targets.delete(partition);
    if(!targets.size)finish();
   }catch(error){targets.clear();fail(error)}
  }});
  await Promise.all([startup,Promise.race([done,new Promise((_,reject)=>{
   timer=setTimeout(()=>reject(Error('reader timeout')),14500);
  })])]);
  return results;
 }finally{clearTimeout(timer);targets.clear();await consumer.disconnect().catch(()=>{})}
}
exports.handle=async(req,send,url,body)=>{
 const host=req.headers.host;
 if(!['127.0.0.1:18580','localhost:18580'].includes(host)||(req.headers.origin&&req.headers.origin!=='http://'+host))
  return send(403,{error:'Открой мастерскую на локальном стенде.'});
 const key=url.searchParams.get('key')||'';
 if(key&&!ticketId.test(key))return send(422,{error:'Проверь номер билета.'});
 if(req.method==='GET'&&url.pathname==='/api/tickets')return send(200,snapshot(key));
 const action=url.pathname.slice('/api/tickets/'.length);
 if(req.method!=='POST'||!['prepare','publish','read'].includes(action))return send(404,{error:'Неизвестный шаг.'});
 const errors=action==='publish'?validate(body):Object.keys(body).length||Array.isArray(body)?['Для этого шага отправь пустой объект {}.']:[];
 if(errors.length)return send(422,{error:errors.join(' ')});
 if(busy)return send(409,{error:'На стенде выполняется другой шаг. Подожди его завершения.'});
 busy=true;
 const admin=kafka.admin();
 let result;
 try{
  await admin.connect();
  await admin.createTopics({topics:[{topic,numPartitions:3,replicationFactor:1}],waitForLeaders:true});
  await inspect(admin);
  if(action==='publish')result=await publish(body);
  if(action==='read')result=await read();
  if(action!=='prepare')await inspect(admin);
  revision++;
 }catch(err){
  console.warn('[tickets]',action,err.name);
  return send(503,{error:'Шаг не подтверждён. Запусти full.cmd, подожди старта Kafka и проверь Messages перед повтором. При повторной отправке того же факта сохрани eventId.'});
 }finally{await admin.disconnect().catch(()=>{});busy=false}
 return send(action==='publish'?201:200,{...snapshot(body.key||key),result});
};
