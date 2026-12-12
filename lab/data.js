'use strict';
// Единственный набор исходных данных для импорта в стенд и для файлов песочниц.
const sales=[
 {_id:'P17',client:'A42',day:'2026-03-02',tariff:'T8',paid:2400,status:'paid',items:[{sku:'YOGA',qty:8,price:300}]},
 {_id:'P18',client:'A42',day:'2026-03-11',tariff:'T1',paid:700,status:'paid',items:[{sku:'POOL',qty:1,price:500},{sku:'TOWEL',qty:1,price:200}]},
 {_id:'P19',client:'B07',day:'2026-03-11',tariff:'T8',paid:3000,status:'paid',items:[{sku:'YOGA',qty:8,price:375}]},
 {_id:'P20',client:'A42',day:'2026-03-15',tariff:'T8',paid:3000,status:'refunded',items:[{sku:'YOGA',qty:8,price:375}]},
 {_id:'P21',client:'A42',day:'2026-04-01',tariff:'T8',paid:3000,status:'paid',items:[{sku:'YOGA',qty:8,price:375}]},
 {_id:'P22',client:'A42',day:'2026-02-28',tariff:'T8',paid:2400,status:'paid',items:[{sku:'YOGA',qty:8,price:300}]}
];
const tariffs=[{_id:'T8',name:'Йога × 8',now:3000},{_id:'T1',name:'Бассейн + полотенце',now:800}];
const redis=['HSET ns8:class:Y17 seats 8 minutes 60','SET ns8:price:T8 3000','SET ns8:paid:P17 2400'];
const names=['Анна','Борис','Лиза','Илья','Даша','Роман','Юля'];
const ids=['A42','B07','L02','I03','D04','R05','Y06'];
const links=[[0,1],[0,2],[1,2],[1,3],[2,4],[1,6],[2,6],[3,5],[4,5]];
const graph=[
 'UNWIND ['+ids.map((id,i)=>`{id:'${id}',name:'${names[i]}'}`).join(',')+'] AS row MERGE (p:Club8 {id:row.id}) SET p.name=row.name',
 'UNWIND ['+links.map(([a,b])=>`['${ids[a]}','${ids[b]}']`).join(',')+'] AS edge MATCH (a:Club8 {id:edge[0]}), (b:Club8 {id:edge[1]}) MERGE (a)-[:FRIEND]->(b)'
];
// Локальное московское время в фиксированном формате для сравнения строк.
const visits=[
 ['A42','2026-03-01 09:00:00','V01','north','yoga'],
 ['A42','2026-03-09 19:00:00','V02','south','pool'],
 ['B07','2026-03-12 08:00:00','V03','north','pool'],
 ['A42','2026-03-15 18:30:00','V04','north','bike'],
 ['A42','2026-03-29 17:00:00','V05','south','pool'],
 ['A42','2026-03-29 17:00:00','V06','north','yoga'],
 ['L02','2026-03-29 20:00:00','V07','south','yoga'],
 ['A42','2026-04-01 00:00:00','V08','north','yoga'],
 ['B07','2026-03-10 09:00:00','V09','south','pool'],
 ['B07','2026-03-15 12:00:00','V10','south','bike'],
 ['D04','2026-03-15 14:30:00','V11','south','pool'],
 ['D04','2026-02-28 23:59:59','V12','north','bike']
];
const vals=arr=>'('+arr.map(v=>"'"+v+"'").join(', ')+')';
const cql=[
 "CREATE KEYSPACE IF NOT EXISTS ns8 WITH replication = {'class':'SimpleStrategy','replication_factor':1}",
 'CREATE TABLE IF NOT EXISTS ns8.visits_by_member (member text, ym text, at_local text, visit_id text, club text, kind text, PRIMARY KEY ((member,ym),at_local,visit_id)) WITH CLUSTERING ORDER BY (at_local DESC, visit_id DESC)',
 ...visits.map(([id,at,...rest])=>'INSERT INTO ns8.visits_by_member (member,ym,at_local,visit_id,club,kind) VALUES '+vals([id,at.slice(0,7),at,...rest]))
];
const activities=[
 [1,'Йога для начинающих','Мягкая йога для спины и растяжка','north',[1,0,0]],
 [2,'Пилатес','Здоровая спина и растяжка','north',[0.9,0.2,0]],
 [3,'Йога на рассвете','Йога и медитация','south',[1,0.01,0]],
 [4,'Интервальный велотренажёр','Скорость и выносливость','north',[0,1,0]],
 [5,'Свободное плавание','Восстановление в бассейне','south',[0,0.1,1]],
 [6,'Аквааэробика','Мягкая нагрузка в воде','north',[0.1,0.3,1]],
 [7,'Вечерний стретчинг','Йога и растяжка для опытных','north',[0.72,0.45,0.12]]
];
const vectors=activities.map(([id,title,info,club,vector])=>({id,vector,payload:{title,club}}));
const docs=activities.map(([id,title,info,club])=>({id,title,info,club}));
const mapping={settings:{number_of_shards:1,number_of_replicas:0},mappings:{properties:{id:{type:'integer'},title:{type:'text'},info:{type:'text'},club:{type:'keyword'}}}};
const chSchema='member String, at_local String, visit_id String, club String, kind String';
const click=[
 'CREATE TABLE IF NOT EXISTS ns8_visits ('+chSchema+') ENGINE = MergeTree ORDER BY (club, at_local, visit_id)',
 'INSERT INTO ns8_visits VALUES '+visits.map(vals).join(',\n')
];
const virtualCH=`WITH ns8_visits AS (SELECT * FROM values('${chSchema}',\n${visits.map(vals).join(',\n')}))\n`;
// Имена и коды в карте связей и в SQL поступают из одних и тех же строк.
const equipment=[['B7','north'],['B8','north'],['B9','south'],['B10','north']];
const rides=[
 ['R1','B7','A42','2026-03-01 10:00','2026-03-01 11:00'],
 ['R2','B7','B07','2026-03-02 10:00',null],
 ['R3','B8','A42','2026-03-03 10:00','2026-03-03 11:00'],
 ['R4','B9','D04','2026-03-04 10:00',null]
];
const pg=[
 'CREATE TABLE IF NOT EXISTS ns8_equipment (bike text PRIMARY KEY, station text NOT NULL)',
 'CREATE TABLE IF NOT EXISTS ns8_rides (ride text PRIMARY KEY, bike text NOT NULL REFERENCES ns8_equipment(bike), member text NOT NULL, started timestamp NOT NULL, returned timestamp, CHECK(returned IS NULL OR returned >= started))',
 "INSERT INTO ns8_equipment VALUES "+equipment.map(vals).join(',')+" ON CONFLICT DO NOTHING",
 "INSERT INTO ns8_rides VALUES "+rides.map(row=>'('+row.map(v=>v===null?'NULL':"'"+v+"'").join(',')+')').join(',')+" ON CONFLICT DO NOTHING"
];
module.exports={sales,tariffs,redis,graph,cql,click,virtualCH,pg,vectors,docs,mapping,visits,ids,names,links,equipment,rides};
