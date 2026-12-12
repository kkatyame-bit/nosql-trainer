UNWIND [{id:'A42',name:'Анна'},{id:'B07',name:'Борис'},{id:'L02',name:'Лиза'},{id:'I03',name:'Илья'},{id:'D04',name:'Даша'},{id:'R05',name:'Роман'},{id:'Y06',name:'Юля'}] AS row MERGE (p:Club8 {id:row.id}) SET p.name=row.name;

UNWIND [['A42','B07'],['A42','L02'],['B07','L02'],['B07','I03'],['L02','D04'],['B07','Y06'],['L02','Y06'],['I03','R05'],['D04','R05']] AS edge MATCH (a:Club8 {id:edge[0]}), (b:Club8 {id:edge[1]}) MERGE (a)-[:FRIEND]->(b);
