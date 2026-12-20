'use strict';
const fs=require('node:fs');
const http=require('node:http');
const {MongoClient}=require('mongodb');
const {createClient}=require('redis');
const {Client:Cas}=require('cassandra-driver');
const {Pool}=require('pg');
const data=require('./data');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function check(ok,msg){if(!ok)throw Error(msg)}
const toRows=(cols,rows)=>rows.map(r=>Object.fromEntries(cols.map((c,i)=>[c,r[i]])));
async function call(url,method='GET',body,headers={}){
 const response=await fetch(url,{method,signal:AbortSignal.timeout(16000),headers:{'Content-Type':'application/json',...headers},body:body==null?undefined:typeof body==='string'?body:JSON.stringify(body)});
 const text=await response.text();
 let result;try{result=JSON.parse(text)}catch{result=text}
 check(response.ok,result?.error?.reason||result?.status?.error||text.slice(0,800)||'HTTP '+response.status);
 return result
}
const json=s=>{try{return JSON.parse(s)}catch(e){throw Error('Проверь JSON. Используй двойные кавычки. '+e.message)}};
const mongo=new MongoClient('mongodb://mongo:27017',{serverSelectionTimeoutMS:3000});
const mdb=mongo.db('club8');
const redis=createClient({url:'redis://redis:6379',socket:{connectTimeout:3500,reconnectStrategy:n=>Math.min(5000,300+n*500)}});
redis.on('error',()=>{});
const cass=new Cas({contactPoints:['cass'],localDataCenter:'datacenter1',socketOptions:{connectTimeout:5000,readTimeout:6500}});
const pg=new Pool({host:'pg',user:'club',password:'local_club_only',database:'club',connectionTimeoutMillis:4000,statement_timeout:5000});
pg.on('error',()=>{});
async function cypher(stmt){
 const r=await call('http://neo:7474/db/neo4j/tx/commit','POST',{statements:[{statement:stmt}]});
 if(r.errors?.length)throw Error(r.errors[0].message);
 const a=r.results[0];return toRows(a.columns,a.data.map(x=>x.row))
}
const qurl='http://vectors:6333/collections/club8';
const surl='http://search:9200/club8';
const ch=(sql,read=false)=>call('http://analytics:8123/?database=club&max_execution_time=6&max_result_rows=200&result_overflow_mode=break'+(read?'&readonly=1&default_format=JSON':''),'POST',sql,{'X-ClickHouse-User':'club','X-ClickHouse-Key':'local_club_only','Content-Type':'text/plain'});
const seed={
 async mongo(){
  for(const name of ['sales','tariffs'])for(const x of data[name])await mdb.collection(name).replaceOne({_id:x._id},x,{upsert:true});
  await mdb.collection('sales').createIndex({client:1,status:1,day:-1});
 },
 async redis(){
  if(!redis.isOpen)await redis.connect();
  for(const cmd of data.redis)await redis.sendCommand(cmd.split(' '))
 },
 async neo(){for(const q of data.graph)await cypher(q)},
 async cass(){await cass.connect();for(const q of data.cql)await cass.execute(q)},
 async vectors(){
  const collections=await call('http://vectors:6333/collections');
  if(!collections.result.collections.some(c=>c.name==='club8'))await call(qurl,'PUT',{vectors:{size:3,distance:'Cosine'}});
  await call(qurl+'/points?wait=true','PUT',{points:data.vectors})
 },
 async search(){
  if((await fetch(surl,{method:'HEAD',signal:AbortSignal.timeout(3000)})).status===404)await call(surl,'PUT',data.mapping);
  for(const x of data.docs)await call(surl+'/_doc/'+x.id,'PUT',x);
  await call(surl+'/_refresh','POST')
 },
 async analytics(){
  await ch(data.click[0]);
  const count=Number(await ch('SELECT count() FROM ns8_visits FORMAT TabSeparated'));
  if(!count)await ch(data.click[1]);
  else check(count===data.visits.length,'Неполный набор посещений.')
 },
 async pg(){for(const sql of data.pg)await pg.query(sql)}
};
const query={
 async mongo(q){
  const m=q.match(/^db\.(sales|tariffs)\.(find|aggregate|countDocuments)\s*\(([\s\S]*)\)$/);
  check(m,'Введи db.sales.find({...}), db.sales.countDocuments({...}) или db.sales.aggregate([...]). Для сортировки используй этап $sort в aggregate.');
  const arg=json(m[3].trim()||(m[2]==='aggregate'?'[]':'{}'));
  check(!/\$(?:out|merge|function|where|accumulator|unionWith|graphLookup|changeStream|currentOp)\b/i.test(JSON.stringify(arg)),'В этой лаборатории разрешены только операции чтения учебных данных.');
  const coll=mdb.collection(m[1]);
  if(m[2]==='countDocuments')return {count:await coll.countDocuments(arg,{maxTimeMS:4000})};
  if(m[2]==='aggregate'){check(Array.isArray(arg),'Ожидается массив этапов.');return coll.aggregate([...arg,{$limit:100}],{maxTimeMS:4000}).toArray()}
  return coll.find(arg,{maxTimeMS:4000}).limit(100).toArray()
 },
 async redis(q){
  const lines=q.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  check(lines.length<=12,'До 12 команд за запуск.');
  const cmds=lines.map(line=>{
    const [c,key,...arg]=line.split(/\s+/),cmd=c.toUpperCase();
    check(/^ns8:[\w:-]{1,90}$/.test(key||''),'Ключ начинается с ns8: и содержит латинские буквы, цифры, дефис или двоеточие.');
    if(cmd==='SET'){
      check(key.startsWith('ns8:hold:')&&/^[\w:-]{1,48}$/.test(arg[0]||''),'Запись только в ns8:hold:… со значением без пробелов.');
      const flags=arg.slice(1).join(' ').toUpperCase();
      check(/^(?:NX )?EX (?:[1-9]|[1-9][0-9]|1[01][0-9]|120)(?: NX)?$/.test(flags)&&flags.split('NX').length<=2,'Укажи EX от 1 до 120 секунд, при необходимости NX.');
    }else check(['GET','TTL','HGETALL','EXISTS'].includes(cmd)&&!arg.length,'Разрешены GET, TTL, HGETALL, EXISTS и SET с EX для удержания.');
    return [cmd,key,...arg]
  });
  const result=[];for(const c of cmds)result.push({command:c.join(' '),reply:await redis.sendCommand(c)});return result
 },
 async neo(q){
  check(/^(?:MATCH|OPTIONAL MATCH|WITH)\b/i.test(q)&&!/\b(?:CALL|LOAD|MERGE|FOREACH|DELETE|CREATE|SET|REMOVE|DROP|USE|SHOW|ALTER|UNION)\b/i.test(q),'Отправь один запрос MATCH … RETURN без изменения графа.');
  return (await cypher(q)).slice(0,100)
 },
 async cass(q){
  check(/^SELECT\b/i.test(q)&&/\bFROM\s+ns8\.visits_by_member\b/i.test(q),'Нужен SELECT из ns8.visits_by_member.');
  return (await cass.execute(q,[],{fetchSize:100})).rows
 },
 async vectors(q){
  const body=json(q);
  check(Array.isArray(body.query)&&body.query.length===3&&body.query.every(Number.isFinite),'query — массив из трёх чисел.');
  return (await call(qurl+'/points/query','POST',{query:body.query,filter:body.filter,limit:Math.min(20,body.limit||5),with_payload:true})).result.points
 },
 async search(q){
  const body=json(q);
  check(body.query&&!/script|runtime_mappings|percolate/i.test(JSON.stringify(body)),'Нужно тело поискового запроса с полем query.');
  return (await call(surl+'/_search','POST',{query:body.query,size:Math.min(20,body.size||10),sort:body.sort})).hits.hits.map(hit=>({...hit._source,score:hit._score}))
 },
 async analytics(q){
  check(/^SELECT\b/i.test(q)&&/\bFROM\s+ns8_visits\b/i.test(q)&&!/\b(?:url|remote|remoteSecure|s3|file|executable|INTO|FORMAT|SETTINGS|join|union|cluster)\b/i.test(q),'Отправь один SELECT FROM ns8_visits без FORMAT и SETTINGS.');
  return (await ch(q,true)).data
 },
 async pg(q){
  check(/^SELECT\b/i.test(q)&&/\bns8_(?:equipment|rides)\b/i.test(q),'Доступен один SELECT из ns8_equipment или ns8_rides.');
  const c=await pg.connect();
  try{await c.query('BEGIN READ ONLY');return (await c.query(q)).rows.slice(0,100)}
  finally{await c.query('ROLLBACK');c.release()}
 }
};
const inspect=require('./inspect')({mdb,redis,cypher,cass,call,qurl,surl,ch,pg});
const keys=Object.keys(seed),status=Object.create(null);
async function bootstrap(k){
 if(process.env.CORE_ONLY==='1'&&keys.indexOf(k)>=4){status[k]={ready:false,off:true,message:'Отключено в базовом режиме'};return}
 status[k]={ready:false,message:'Подготовка базы…'};
 for(;;)try{
   if(process.env.CLUB_EXISTING==='1'){
     if(k==='redis'&&!redis.isOpen)await redis.connect();
     if(k==='cass')await cass.connect();
     await inspect[k]();
   }else await seed[k]();
   status[k]={ready:true,message:'Готово'};console.log(k+' ready');return
 }catch(e){status[k].message='Ожидаем базу · '+e.message.slice(0,150);console.log(k,e.message.slice(0,160));await sleep(4500)}
}
const server=http.createServer(async(req,res)=>{
 const send=(code,v,type='application/json')=>{res.writeHead(code,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"});res.end(type==='application/json'?JSON.stringify(v):v)};
 try{
  check(/^(?:127\.0\.0\.1|localhost):18480$/.test(req.headers.host||''),'Используйте http://127.0.0.1:18480');
  if(req.method==='GET'&&['/','/START.html'].includes(req.url))return send(200,fs.readFileSync('desk.html'),'text/html');
  if(req.method==='GET'&&req.url==='/status')return send(200,status);
  if(req.method==='GET'&&['/index-demo','/index-demo?client=B07','/index-demo?client=A42'].includes(req.url)){
   const client=req.url.endsWith('=A42')?'A42':'B07';
   check(status.mongo.ready,'MongoDB запускается. Попробуй через минуту.');
   const plans=[];
   for(const [name,hint] of [['Просмотр всех',{$natural:1}],['По индексу',{client:1,status:1,day:-1}]]){
    const query=()=>mdb.collection('sales').find({client}).hint(hint).maxTimeMS(4000);
    const r=await query().explain('executionStats');
    const ids=(await query().toArray()).map(x=>x._id).sort();
    const s=r.executionStats;
    plans.push({name,ids,docs:s.totalDocsExamined,keys:s.totalKeysExamined,returned:s.nReturned})
   }
   return send(200,{plans})
  }
  if(req.method==='GET'&&/^\/(?:clients\.html|explorer\.html|index\.html|architecture\.html|inside\.html|services\.html|engine\.html|speed\.html|scale\.html|workbook\.html|Workbook\.pdf|opening\.png|TZ\.html|TZ\.txt|practice\.html|club\.png|data\/[a-z0-9-]+\.[a-z]+)$/.test(req.url)){
   const file='course'+req.url;
   if(!fs.existsSync(file))return send(404,{error:'Файл не найден'});
   if(file.endsWith('png')){res.writeHead(200,{'Content-Type':'image/png','Cache-Control':'private,max-age=3600'});return res.end(fs.readFileSync(file))}
   return send(200,fs.readFileSync(file),file.endsWith('html')?'text/html':file.endsWith('.pdf')?'application/pdf':'text/plain')
  }
  if(req.method!=='POST'||!['/query','/pg-demo','/inspect'].includes(req.url))return send(404,{error:'Нет такой страницы'});
  check(req.headers.origin==='http://'+req.headers.host&&req.headers['content-type']==='application/json','Запускай запросы со страницы стенда.');
  let raw='';req.setEncoding('utf8');for await(const chunk of req){raw+=chunk;check(raw.length<16000,'Слишком большой запрос.')}
  if(req.url==='/pg-demo'){
   check(status.pg.ready,'Нужен полный стенд с PostgreSQL. Запусти start.cmd и дождись готовности.');
   return send(200,await require('./pg-demo')(pg,json(raw)))
  }
  const {db,text}=json(raw);
  check(keys.includes(db)&&status[db].ready,'База ещё не готова. Подожди несколько секунд.');
  if(req.url==='/inspect')return send(200,await inspect[db]());
  const q=String(text||'').trim().replace(/;$/,'').trim();
  check(q.length>0&&!q.includes(';'),'Принимается один запрос за раз. В Redis разделяй команды переводом строки.');
  const result=await query[db](q);return send(200,{result})
 }catch(e){return send(400,{error:String(e.message||e).slice(0,1200)})}
});
for(const k of keys)bootstrap(k);
server.listen(8080,'0.0.0.0');
