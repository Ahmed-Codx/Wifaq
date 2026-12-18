import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import worker from './worker.mjs'
const db=new DatabaseSync(':memory:')
for(const file of ['0000_feedback','0001_counts','0002_surveys','0003_private_pilot','0007_final_step'])db.exec(readFileSync(new URL('./drizzle/'+file+'.sql',import.meta.url),'utf8'))
const env={DB:{prepare(sql){const s=db.prepare(sql);const bind=(...args)=>({first:()=>s.get(...args),run:()=>s.run(...args)});return {...bind(),bind}},batch:items=>items.map(s=>s.run())}}
const origin='https://wifaq.test'
const post=(path,body,extra={})=>worker.fetch(new Request(origin+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...extra},body:JSON.stringify(body)}),env)
const get=()=>worker.fetch(new Request(origin+'/api/survey'),env)
assert.deepEqual(await (await get()).json(),{responses:0,enjoyment:null,community:null,overall:null})
const id=crypto.randomUUID()
const vote={id,enjoyment:8,community:6}
assert.equal((await post('/api/survey',vote)).status,409)
await post('/api/counts',{id,step:'register'})
assert.equal((await post('/api/survey',vote)).status,409)
await post('/api/counts',{id,step:'complete'})
for(const body of [{...vote,enjoyment:0},{...vote,community:11},{...vote,community:5.5},{...vote,name:'Private'},{...vote,id:'bad'},null])assert.equal((await post('/api/survey',body)).status,400)
assert.equal((await post('/api/survey',vote,{Origin:'https://other.test'})).status,403)
assert.equal((await worker.fetch(new Request(origin+'/api/survey',{headers:{'Sec-Fetch-Site':'cross-site'}}),env)).status,403)
assert.deepEqual(await (await post('/api/survey',vote)).json(),{responses:1,enjoyment:8,community:6,overall:7})
assert.deepEqual(await (await post('/api/survey',{...vote,enjoyment:10,community:10})).json(),{responses:1,enjoyment:10,community:10,overall:10})
const other=crypto.randomUUID()
for(const step of ['register','complete'])await post('/api/counts',{id:other,step})
assert.deepEqual(await (await post('/api/survey',{id:other,enjoyment:6,community:4})).json(),{responses:2,enjoyment:8,community:7,overall:7.5})
assert.deepEqual(db.prepare('PRAGMA table_info(demo_surveys)').all().map(x=>x.name),['id_hash','enjoyment','community'])
assert.equal((await get()).headers.get('Cache-Control'),'no-store')
assert.equal((await worker.fetch(new Request(origin+'/api/survey',{method:'DELETE'}),env)).status,405)
db.exec('UPDATE feedback_limits SET hits=1000')
assert.equal((await post('/api/survey',vote)).status,429)
console.log('Passed survey aggregates, duplicate updates, completed-only voting, privacy, validation and throttling')
