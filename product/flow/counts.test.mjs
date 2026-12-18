import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import worker from './worker.mjs'

const db=new DatabaseSync(':memory:')
const migrate=name=>db.exec(readFileSync(new URL('./drizzle/'+name+'.sql',import.meta.url),'utf8'))
migrate('0000_feedback')
db.exec("INSERT INTO feedback(screen,lang,message) VALUES('intro','en','Existing feedback')")
migrate('0001_counts')
migrate('0002_surveys')
migrate('0003_private_pilot')
migrate('0007_final_step')
const env={DB:{
  prepare(sql){
    const stmt=db.prepare(sql)
    return {
      first:()=>stmt.get(),
      bind:(...values)=>({first:()=>stmt.get(...values),run:()=>stmt.run(...values)})
    }
  },
  batch(items){
    db.exec('BEGIN')
    try {
      const result=items.map(s=>s.run())
      db.exec('COMMIT')
      return result
    } catch(error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
}}
const origin='https://example.test', api=origin+'/api/counts'
const headers={Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'}
const post=(data,extra={})=>worker.fetch(new Request(api,{method:'POST',headers,body:JSON.stringify(data),...extra}),env)
const get=(options={})=>worker.fetch(new Request(api,options),env)
async function totals(fetching,registered,completed,cases=0,joined=0) {
  const response=await fetching
  assert.equal(response.status,200)
  assert.equal(response.headers.get('Cache-Control'),'no-store')
  assert.deepEqual(await response.json(),{registered,completed,cases,invited:{registered:joined,completed:0,responses:0,enjoyment:null,community:null,overall:null}})
}

const id=crypto.randomUUID(), other=crypto.randomUUID()
const register={id,step:'register'}, complete={id,step:'complete'}
await totals(get(),0,0)
assert.equal((await get({method:'DELETE'})).status,405)
assert.equal((await get({headers:{Origin:'https://other.test'}})).status,403)
assert.equal((await get({headers:{'Sec-Fetch-Site':'cross-site'}})).status,403)
assert.equal((await post(register,{headers:{'Content-Type':'application/json'}})).status,403)
assert.equal((await post(register,{headers:{...headers,Origin:'https://other.test'}})).status,403)
assert.equal((await post(register,{headers:{...headers,'Content-Type':'text/plain'}})).status,415)
assert.equal((await post(register,{body:'{'})).status,400)
assert.equal((await post(register,{body:' '.repeat(257)})).status,413)
for (const invalid of [null, [], {}, {id}, {id,step:'married'}, {...register,name:'Example'}, {...register,answers:[]},
  {id:'not-an-id',step:'register'}, {id:[id],step:'complete'}, {id:'00000000-0000-0000-0000-000000000000',step:'register'}]) {
  assert.equal((await post(invalid)).status,400)
}
assert.equal(db.prepare('SELECT count(*) AS n FROM feedback_limits').get().n,0)
await totals(post(complete),0,0)
await totals(post(register),1,0)
await totals(post({...register,id:id.toUpperCase()}),1,0)
await totals(post({...complete,id:other}),1,0)
await Promise.all(Array.from({length:4},()=>totals(post(complete),1,1)))
await totals(post(register),1,1)
await totals(post({...register,id:other}),2,1)
await totals(get(),2,1)

// Cases are counted once each, independently of the number of invitations,
// submitted answers, closed status or whether expired data has been purged yet.
const stamp=Math.floor(Date.now()/1000)
const insert=db.prepare('INSERT INTO pilot_cases(id,owner,label,created,expires,closed) VALUES(?,?,?,?,?,?)')
for(const [key,closed,ttl] of [['new',0,3600],['joined',0,3600],['done',1,3600],['expired',0,0]]){
  insert.run(key,'Owner','Private label',stamp-86400,stamp+ttl,closed)
  for(const slot of [0,1])db.prepare('INSERT INTO pilot_members(id,case_id,slot,invite_hash,name,login_hash,answers) VALUES(?,?,?,?,?,?,?)')
    .run(key+slot,key,slot,'invite-'+key+slot,key==='new'?null:'Private name',key==='new'?null:'login-'+key+slot,'{"q1":{"value":0}}')
}
await totals(get(),2,1,3,4)
await totals(post(register),2,1,3,4)
db.exec("DELETE FROM pilot_cases WHERE id='joined'")
await totals(get(),2,1,2,2)
db.exec("DELETE FROM pilot_cases")
await totals(get(),2,1)

const hashes=db.prepare('SELECT * FROM demo_registrations').all()
assert.equal(hashes.length,2)
for (const row of hashes) {
  assert.deepEqual(Object.keys(row),['id_hash'])
  assert.match(row.id_hash,/^[0-9a-f]{64}$/)
}
assert.ok(hashes.some(row=>row.id_hash===db.prepare('SELECT id_hash FROM demo_completions').get().id_hash))
assert.throws(()=>db.prepare('INSERT INTO demo_completions VALUES(?)').run('0'.repeat(64)),/FOREIGN KEY/)
assert.equal(db.prepare('SELECT message FROM feedback').get().message,'Existing feedback')

// Freeze the minute boundary so the limit check never depends on wall time.
const clock=Date.now, now=clock()
try {
  Date.now=()=>now
  await totals(post(register),2,1)
  db.exec('UPDATE feedback_limits SET hits=60')
  const busy=await post({...complete,id:other})
  assert.equal(busy.status,429)
  assert.equal(busy.headers.get('Retry-After'),'60')
  await totals(get(),2,1)
  const note=await worker.fetch(new Request(origin+'/api/feedback',{method:'POST',headers,
    body:JSON.stringify({screen:'intro',lang:'en',message:'Independent budget'})}),env)
  assert.equal(note.status,201)
  Date.now=()=>now+121000
  await totals(post({...complete,id:other}),2,2)
  assert.equal(db.prepare('SELECT count(*) AS n FROM feedback_limits').get().n,1)
} finally { Date.now=clock }
const unavailable=await worker.fetch(new Request(api),{})
assert.equal(unavailable.status,503)
assert.deepEqual(await unavailable.json(),{ok:false})
db.close()
console.log('Verified live demo totals, duplicate and out-of-order writes, bounded payloads, throttling and feedback isolation')
