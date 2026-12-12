'use strict';
// Только фиксированные учебные опыты. Соединение удерживается до полного отката.
module.exports=async function demo(pool,{name,choices}){
 const limits={plan:[2,2,2],race:[2,3],atomic:[2,2]};
 const bounds=Object.hasOwn(limits,name)&&limits[name];
 if(!bounds||!Array.isArray(choices)||choices.length!==bounds.length||!choices.every((n,i)=>Number.isInteger(n)&&n>=0&&n<bounds[i]))throw Error('Проверь параметры опыта.');
 const [a,b]=choices;
 const client=await pool.connect(),run=(sql,vals)=>client.query(sql,vals);
 try{
  await run('BEGIN');
  if(name==='plan'){
   await run('CREATE TEMP TABLE sample AS SELECT n AS id, n%1000 AS member, n AS started FROM generate_series(1,20000) AS n');
   await run('ANALYZE sample');
   const sql='EXPLAIN (ANALYZE, FORMAT JSON) SELECT * FROM sample WHERE member = 42 ORDER BY started DESC LIMIT 10';
   const read=async()=>{
    const root=(await run(sql)).rows[0]['QUERY PLAN'][0].Plan;
    function trace(p){return [[p['Node Type'],p['Actual Rows'],p['Rows Removed by Filter']||0],...(p.Plans||[]).flatMap(trace)]}
    return trace(root).reverse();
   };
   const before=await read();
   await run('CREATE INDEX by_client ON sample(member,started DESC)');
   return {sql,before,after:await read()};
  }
  if(name==='race'){
   await run('CREATE TEMP TABLE trips (bike text, person text, returned timestamp)');
   await run("INSERT INTO trips VALUES ('B8','R3',now())");
   const sql=b?'CREATE UNIQUE INDEX one_ride ON trips(bike)'+(b===2?' WHERE returned IS NULL':''):'';
   if(sql)await run(sql);
   const attempts=[];
   for(const user of a?['Лиза','Анна']:['Анна','Лиза']){
    await run('SAVEPOINT attempt');
    try{
     await run("INSERT INTO trips VALUES ('B8',$1,NULL)",[user]);
     attempts.push([user,'Принято']);
    }catch(e){
     if(e.code!=='23505')throw e;
     await run('ROLLBACK TO attempt');
     attempts.push([user,'Конфликт уникальности · 23505']);
    }
   }
   return {attempts,sql,active:(await run('SELECT count(*)::int AS n FROM trips WHERE returned IS NULL')).rows[0].n};
  }
  await run('CREATE TEMP TABLE wallet(id int, amount int)');
  await run('CREATE TEMP TABLE trip(id int)');
  await run('INSERT INTO wallet VALUES (1,500)');
  if(a)await run('SAVEPOINT payment');
  await run('UPDATE wallet SET amount=amount-300 WHERE id=1');
  if(b)await run('INSERT INTO trip VALUES (1)');
  else if(a)await run('ROLLBACK TO payment');
  return (await run('SELECT amount, (SELECT count(*)::int FROM trip) AS rides FROM wallet')).rows[0];
 }finally{
  let discard=false;
  try{await run('ROLLBACK')}catch{discard=true}
  client.release(discard);
 }
};
