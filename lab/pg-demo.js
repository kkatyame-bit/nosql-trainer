'use strict';
// Только фиксированные учебные опыты. Соединение удерживается до полного отката.
module.exports=async function demo(pool,{name,choices}){
 const limits={plan:[2,2,2],race:[2,3],atomic:[2,2],engine:[],speed:[]};
 const bounds=Object.hasOwn(limits,name)&&limits[name];
 if(!bounds||!Array.isArray(choices)||choices.length!==bounds.length||!choices.every((n,i)=>Number.isInteger(n)&&n>=0&&n<bounds[i]))throw Error('Проверь параметры опыта.');
 const [a,b]=choices;
 const client=await pool.connect(),run=(sql,vals)=>client.query(sql,vals);
 try{
  await run('BEGIN');
  if(name==='speed'){
   // Условия опыта зафиксированы. Параметры SQL не поступают из браузера.
   await run("SET LOCAL statement_timeout = '6s'");
   const source='(id int, member int, visited_at timestamp, club text)';
   await run('CREATE TEMP TABLE visits_all '+source);
   await run('CREATE TEMP TABLE visits_parts '+source+' PARTITION BY RANGE(visited_at)');
   for(let m=1;m<=6;m++){
    const bounds="FROM ('2026-0"+m+"-01') TO ('2026-0"+(m+1)+"-01')";
    await run('CREATE TEMP TABLE visits_m'+m+' PARTITION OF visits_parts FOR VALUES '+bounds);
   }
   await run("INSERT INTO visits_all SELECT n+1, n%400, timestamp '2026-01-01' + (n/10000)*interval '1 month' + (n%10000)*interval '4 minutes', CASE WHEN n%7<3 THEN 'north' ELSE 'south' END FROM generate_series(0,59999) n");
   await run('INSERT INTO visits_parts SELECT * FROM visits_all');
   const tests=[];
   for(const table of ['visits_all','visits_parts']){
    await run('ANALYZE '+table);
    for(let idx=0;idx<3;idx++){
     if(idx)await run('CREATE INDEX '+table+'_idx ON '+table+(idx===1?' (member)':' (member, visited_at DESC, id DESC)'));
     for(const condition of ["visited_at >= TIMESTAMP '2026-03-01' AND visited_at < TIMESTAMP '2026-04-01'","date_trunc('month', visited_at) = TIMESTAMP '2026-03-01'"]){
      const sql='SELECT id, visited_at, club FROM '+table+'\nWHERE member = 42 AND '+condition+'\nORDER BY visited_at DESC, id DESC LIMIT 10';
      const data=(await run('EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) '+sql)).rows[0]['QUERY PLAN'][0];
      const ids=(await run(sql)).rows.map(x=>x.id);
      const operators=[];
      function walk(p,d=0){
       operators.push({op:p['Node Type'],level:d,relation:p['Relation Name'],index:p['Index Name'],cond:p['Index Cond'],filter:p.Filter,order:p['Sort Method'],loops:p['Actual Loops'],estimate:p['Plan Rows'],actual:p['Actual Rows'],removed:p['Rows Removed by Filter']||0,hits:p['Local Hit Blocks'],reads:p['Local Read Blocks'],ms:p['Actual Total Time']});
       for(const child of p.Plans||[])walk(child,d+1);
      }
      walk(data.Plan);
      tests.push({sql,operators,ids,planning:data['Planning Time'],execution:data['Execution Time']});
     }
     if(idx)await run('DROP INDEX '+table+'_idx');
    }
   }
   return {tests};
  }
  if(name==='engine'){
   await run("SET LOCAL statement_timeout = '5s'");
   await run("CREATE TEMP TABLE cards AS SELECT n AS id, CASE n WHEN 42 THEN 'Анна' WHEN 15042 THEN 'Лиза' ELSE 'Клиент '||n END AS name FROM generate_series(1,20000) n");
   await run('ANALYZE cards');
   const keys=(await run('SELECT id,name,ctid::text AS tid FROM cards WHERE id IN (42,15042) ORDER BY id')).rows;
   const {pages,rows}=(await run("SELECT relpages AS pages,reltuples::int AS rows FROM pg_class WHERE oid='pg_temp.cards'::regclass")).rows[0];
   const scans=async()=>{
    const list=[];
    for(const filter of ['id = 42','id = 15042','id <= 16000']){
     const sql='SELECT name FROM cards WHERE '+filter;
     const measured=(await run('EXPLAIN (ANALYZE, BUFFERS, TIMING OFF, FORMAT JSON) '+sql)).rows[0]['QUERY PLAN'][0].Plan;
     list.push({sql,plan:measured});
    }
    return list;
   };
   const ranges=async()=>{
    const points=[];
    for(let n=0;n<=20000;n+=1000){
     const measured=(await run('EXPLAIN (ANALYZE, TIMING OFF, FORMAT JSON) SELECT name FROM cards WHERE id <= '+(n||1))).rows[0]['QUERY PLAN'][0].Plan;
     points.push([n||1,measured['Node Type'],measured['Total Cost'],measured['Plan Rows'],measured['Actual Rows']]);
    }
    return points;
   };
   const before=await scans(),seqRange=await ranges();
   const costs=(await run('SELECT current_setting($1)::float AS page, current_setting($2)::float AS tuple, current_setting($3)::float AS op',['seq_page_cost','cpu_tuple_cost','cpu_operator_cost'])).rows[0];
   await run('CREATE UNIQUE INDEX cards_id ON cards USING btree(id)');
   const normal=await scans(),normalRange=await ranges();
   // Эти параметры действуют только внутри опыта с альтернативным путём.
   await run('SET LOCAL enable_seqscan = off');
   await run('SET LOCAL enable_bitmapscan = off');
   const index=await scans(),idxRange=await ranges();
   const curve=normalRange.map(([n,type,cost,est,actual],j)=>({n,type,cost,est,actual,seq:seqRange[j][2],idx:idxRange[j][2]}));
   return {keys,pages,rows,before,normal,index,curve,costs};
  }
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
