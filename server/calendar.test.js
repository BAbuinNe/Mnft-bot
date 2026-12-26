import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {seedCalendars} from './calendar.js';
import {getModelImagePath} from './car-models.js';
import {existsSync} from 'node:fs';
test('Calendar upgrade catalog is idempotent and all weighted models have assets',async()=>{
 const sql=new DatabaseSync(':memory:');
 sql.exec("CREATE TABLE m_nft_collections(id,name,updateble); INSERT INTO m_nft_collections VALUES(10,'March Calendar',0); CREATE TABLE models(name,file_name,rarity,collection_id)");
 const db=Object.fromEntries(['run','get','all'].map(k=>[k,(s,args=[])=>sql.prepare(s)[k](...args)]));
 await seedCalendars(db);
 await seedCalendars(db);
 const models=db.all('select * from models where collection_id=10');
 assert.equal(models.length,15);
 assert.equal(models.reduce((a,m)=>a+m.rarity,0),100);
 assert.equal(db.get('select updateble from m_nft_collections').updateble,1);
 for(const m of models) assert.ok(existsSync(new URL('../client/client'+getModelImagePath('March Calendar',m.file_name),import.meta.url)));
 sql.close();
});
