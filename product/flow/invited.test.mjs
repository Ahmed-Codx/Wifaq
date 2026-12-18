// Exercise the actual public and invitation endpoints together, with no live data.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {test} from 'node:test'
import worker from './worker.mjs'
import questions from './questions.json' with {type:'json'}

test('live totals count each invited participant once and protect small survey groups',async t=>{
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 const dir=new URL('./drizzle/',import.meta.url)
 for(const file of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort()){
  db.exec(readFileSync(new URL(file,dir),'utf8'))
 }
 const DB={
  prepare(sql){
   const stmt=db.prepare(sql)
   const bind=(...args)=>({
    first:()=>stmt.get(...args)??null, all:()=>({results:stmt.all(...args)}),
    run:()=>stmt.run(...args)
   })
   return {bind,...bind()}
  },
  batch(statements){
   db.exec('BEGIN')
   try{
    const result=statements.map(s=>s.run())
    db.exec('COMMIT')
    return result
   }catch(error){db.exec('ROLLBACK');throw error}
  }
 }
 const origin='https://wifaq.test'
 const env={DB,WIFAQ_ADVISER_EMAIL:'owner@example.test'}
 const owner={'oai-authenticated-user-id':'test-owner','oai-authenticated-user-email':env.WIFAQ_ADVISER_EMAIL}
 const call=(path,who={},body)=>worker.fetch(new Request(origin+'/api/'+path,{
  headers:{Origin:origin,'Content-Type':'application/json',...who},
  method:body?'POST':'GET',body:JSON.stringify(body)
 }),env)
 async function ok(path,who,body){
  const r=await call(path,who,body)
  assert.ok(r.ok,path+' returned '+r.status)
  assert.equal(r.headers.get('Cache-Control'),'no-store')
  return r.json()
 }
 const create=label=>ok('pilot/cases',owner,{label})
 async function join(pair,slot){
  const r=await call('pilot/register',{},{
   invite:pair.invites[slot],name:'Private '+slot,gender:slot?'F':'M',consent:true
  })
  assert.equal(r.status,201)
  const {returnCode}=await r.json()
  return {who:{Cookie:r.headers.get('Set-Cookie').split(';')[0]},code:returnCode}
 }
 const answers=Object.fromEntries(questions.map(q=>[q.id,{value:0}]))
 answers.q37={value:'custom',custom:'Private answer'}
 const submit=(person,pair)=>ok('pilot/answers',person.who,{caseId:pair.id,answers,submit:true})
 const report=pair=>ok('pilot/report',owner,{caseId:pair.id,report:'Confidential report'})
 const visit=(person,pair)=>ok('pilot/final-step',person.who,{caseId:pair.id})
 const rate=(person,pair,rating,community)=>ok('pilot/survey',person.who,{caseId:pair.id,rating,community})
 async function check(cases,registered,completed,responses,enjoyment=null,community=null,overall=null){
  // Exact keys also guard against accidentally exposing an identity, an answer,
  // per-case details, individual ratings or intermediate sums in the public API.
  assert.deepEqual(await ok('counts'),{
   registered:1,completed:1,cases,invited:{registered,completed,responses,enjoyment,community,overall}
  })
 }

 // Demo browsers must contribute neither to private results nor their threshold.
 const id=crypto.randomUUID()
 for(const step of ['register','complete'])await ok('counts',{},{id,step})
 const demo=await ok('survey',{},{id,enjoyment:2,community:4})
 assert.deepEqual(demo,{responses:1,enjoyment:2,community:4,overall:3})
 const first=await create('Private case A'),second=await create('Private case B')
 await check(2,0,0,0)
 const a=await join(first,0)
 await ok('pilot/login',{},{code:a.code})
 await check(2,1,0,0)
 const b=await join(first,1),c=await join(second,0),d=await join(second,1)
 for(const person of [a,b])await submit(person,first)
 await ok('pilot/chemistry',owner,{caseId:first.id,publish:true})
 const step='pilot/final-step',target={caseId:first.id}
 assert.equal((await call(step,a.who,target)).status,409)
 await report(first)
 assert.equal((await call(step,{},target)).status,401)
 assert.equal((await call(step,c.who,target)).status,403)
 assert.equal((await call(step,owner,target)).status,403)
 await ok('pilot/case?caseId='+first.id,owner)
 await check(2,4,0,0)

 await visit(a,first)
 await visit(a,first)
 const own=await ok('pilot/case?caseId='+first.id,a.who)
 const other=await ok('pilot/case?caseId='+first.id,b.who)
 assert.equal(own.self.finalSeen,true)
 assert.equal(other.self.finalSeen,false)
 assert.doesNotMatch(JSON.stringify(other.case),/finalSeen|final_seen/)
 await check(2,4,1,0)
 await rate(a,first,8,7)
 await check(2,4,1,1)
 await rate(b,first,10,9)
 // Ratings saved before the final-screen flag was introduced also prove reach.
 db.prepare('UPDATE pilot_members SET final_seen=0 WHERE case_id=? AND slot=1').run(first.id)
 await check(2,4,2,2)
 await visit(b,first)
 await check(2,4,2,2)

 for(const person of [c,d])await submit(person,second)
 await report(second)
 await visit(c,second)
 await check(2,4,3,2)
 await rate(c,second,9,9)
 await check(2,4,3,3,9,8.3,8.7)
 assert.equal((await call('pilot/survey',d.who,{caseId:second.id,rating:10,community:0})).status,400)
 await check(2,4,3,3,9,8.3,8.7)
 await rate(a,first,7,6)
 await rate(a,first,7,6)
 await check(2,4,3,3,8.7,8,8.3)
 await rate(d,second,6,5)
 await check(2,4,4,4,8,7.3,7.6)
 assert.deepEqual(await ok('survey'),demo)

 // Exclude expired records even before the next private request purges them.
 db.prepare('UPDATE pilot_cases SET expires=0 WHERE id=?').run(first.id)
 await check(1,2,2,2)
 await ok('pilot/delete',owner,{caseId:second.id})
 await check(0,0,0,0)
})
