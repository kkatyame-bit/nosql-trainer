'use strict';
// Only the named teaching objects are exposed. The request never supplies a table name or a command.
module.exports=function inspections({mdb,redis,cypher,cass,call,qurl,surl,ch,pg}){
 const result=(rows,structure,command)=>({rows,structure,command});
 return {
  async mongo(){
   const sets=await Promise.all(['sales','tariffs'].map(async name=>{
    const col=mdb.collection(name);
    return [name,await col.find({}).sort({_id:1}).limit(100).maxTimeMS(4000).toArray(),
     (await col.indexes()).map(({name,key,unique})=>({name,key,unique}))];
   }));
   return result(Object.fromEntries(sets.map(([k,a])=>[k,a])),Object.fromEntries(sets.map(([k,,idx])=>[k,idx])),'club8 · find({}) · listIndexes');
  },
  async redis(){
   const keys=new Set();
   for await(const key of redis.scanIterator({MATCH:'ns8:*',COUNT:100})){
    if(/^ns8:[\w:-]{1,90}$/.test(key))keys.add(key);
    if(keys.size>=100)break;
   }
   const rows=await Promise.all([...keys].sort().map(async key=>{
    const type=await redis.type(key);
    const value=type==='hash'?await redis.hGetAll(key):type==='string'?await redis.get(key):null;
    const ttl=await redis.ttl(key);
    return {key,type,value,ttl};
   }));
   const current=rows.filter(x=>x.ttl!==-2);
   return result({keys:current},current.map(({key,type,ttl})=>({key,type,ttl})),'SCAN MATCH ns8:* · TYPE · GET / HGETALL · TTL');
  },
  async neo(){
   const people=await cypher('MATCH (p:Club8) RETURN p.id AS id, p.name AS name ORDER BY id LIMIT 100');
   const links=await cypher('MATCH (p:Club8)-[:FRIEND]->(q:Club8) RETURN p.id AS source, q.id AS target ORDER BY source, target LIMIT 100');
   const shape=await cypher('MATCH (a:Club8)-[r:FRIEND]->(b:Club8) RETURN DISTINCT labels(a) AS labels, keys(a) AS properties, type(r) AS relationship, labels(b) AS destination LIMIT 10');
   return result({people,links},shape,'MATCH (p:Club8) · MATCH (p:Club8)-[:FRIEND]->(q:Club8)');
  },
  async cass(){
   const read=async q=>(await cass.execute(q)).rows;
   const visits=await read('SELECT member, ym, at_local, visit_id, club, kind FROM ns8.visits_by_member LIMIT 100');
   const schema=await read("SELECT column_name, kind, position, type, clustering_order FROM system_schema.columns WHERE keyspace_name='ns8' AND table_name='visits_by_member'");
   return result({visits},schema,'SELECT … FROM ns8.visits_by_member LIMIT 100 · system_schema.columns');
  },
  async vectors(){
   const {result:meta}=await call(qurl);
   const {result:{points}}=await call(qurl+'/points/scroll','POST',{limit:100,with_payload:true,with_vector:true});
   return result({points},{vectors:meta.config.params.vectors,points_count:meta.points_count,indexed_vectors_count:meta.indexed_vectors_count,status:meta.status},'GET /collections/club8 · POST /collections/club8/points/scroll');
  },
  async search(){
   const hits=(await call(surl+'/_search','POST',{size:100,query:{match_all:{}},sort:[{id:'asc'}]})).hits.hits;
   return result({docs:hits.map(h=>h._source)},(await call(surl+'/_mapping')).club8.mappings,'POST /club8/_search · GET /club8/_mapping');
  },
  async analytics(){
   const read=async q=>(await ch(q,true)).data;
   return result({visits:await read('SELECT * FROM ns8_visits ORDER BY visit_id LIMIT 100')},
    await read("SELECT name, engine, sorting_key, primary_key, partition_key FROM system.tables WHERE database='club' AND name='ns8_visits'"),
    'SELECT * FROM ns8_visits ORDER BY visit_id LIMIT 100 · system.tables');
  },
  async pg(){
   const read=async q=>(await pg.query(q)).rows;
   return result({equipment:await read('SELECT * FROM public.ns8_equipment ORDER BY bike LIMIT 100'),rides:await read('SELECT ride, bike, member, started::text, returned::text FROM public.ns8_rides ORDER BY ride LIMIT 100')},
    {columns:await read("SELECT table_name, column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('ns8_equipment','ns8_rides') ORDER BY table_name, ordinal_position"),
     constraints:await read("SELECT conrelid::regclass::text AS relation, pg_get_constraintdef(oid) AS rule FROM pg_constraint WHERE conrelid IN ('public.ns8_equipment'::regclass,'public.ns8_rides'::regclass) ORDER BY 1,2")},
    'SELECT … FROM ns8_equipment / ns8_rides · information_schema.columns · pg_constraint');
  }
 };
};
