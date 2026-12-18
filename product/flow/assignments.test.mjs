// Exercise the actual pilot authorization and database queries using synthetic
// hosting identities. All migrations run against a fresh, in-memory database.
import assert from 'node:assert/strict'
import {readFileSync, readdirSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {test} from 'node:test'
import worker from './worker.mjs'
import questions from './questions.json' with {type:'json'}

const origin='https://wifaq.test'
const identity=(id,email)=>({'oai-authenticated-user-id':id,'oai-authenticated-user-email':email})
const owner=identity('owner-id','owner@example.test')
const friend=identity('friend-id','friend@example.test')
const stranger=identity('stranger-id','stranger@example.test')

function setup(t){
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  const dir=new URL('./drizzle/',import.meta.url)
  for(const name of readdirSync(dir).filter(n=>n.endsWith('.sql')).sort()){
    db.exec(readFileSync(new URL(name,dir),'utf8'))
  }
  const DB={
    prepare(sql){
      const stmt=db.prepare(sql)
      const bind=(...args)=>({
        first:()=>stmt.get(...args)??null,
        all:()=>({results:stmt.all(...args)}),
        run:()=>{
          const {changes,lastInsertRowid}=stmt.run(...args)
          return {success:true,meta:{changes,last_row_id:lastInsertRowid}}
        }
      })
      return {bind,...bind()}
    },
    batch(statements){
      db.exec('BEGIN')
      try{
        const results=statements.map(s=>s.run())
        db.exec('COMMIT')
        return results
      }catch(error){db.exec('ROLLBACK');throw error}
    }
  }
  const env={WIFAQ_ADVISER_EMAIL:owner['oai-authenticated-user-email'],DB}
  function call(who,path,body){
    const post=body!==undefined
    const headers={...(post?{Origin:origin,'Content-Type':'application/json'}:{}),...who}
    return worker.fetch(new Request(origin+'/api/pilot'+path,{
      method:post?'POST':'GET',headers,body:post?JSON.stringify(body):undefined
    }),env)
  }
  async function ok(who,path,body){
    const response=await call(who,path,body)
    assert.ok(response.ok,path+' returned HTTP '+response.status)
    assert.equal(response.headers.get('Cache-Control'),'no-store')
    return response.json()
  }
  async function denied(who,path,body){
    const response=await call(who,path,body)
    assert.ok([401,403].includes(response.status),path+' should deny access, got HTTP '+response.status)
  }
  async function join(c,slot){
    const r=await call({},'/register',{
      invite:c.invites[slot],name:'Participant '+slot,gender:slot?'F':'M',consent:true
    })
    assert.equal(r.status,201)
    return {Cookie:r.headers.get('Set-Cookie').split(';')[0]}
  }
  async function submit(who,caseId){
    const answers=Object.fromEntries(questions.map(q=>[q.id,{value:0}]))
    answers.q37={value:'custom',custom:'Confidential answer'}
    await ok(who,'/answers',{caseId,answers,submit:true})
  }
  const consent=(who,caseId)=>ok(who,'/consent',{caseId,consent:true,guardian:true})
  const create=label=>ok(owner,'/cases',{label})
  async function grant(){
    const {id}=await ok(owner,'/advisers',{email:'friend@example.test'})
    await ok(friend,'/accept-adviser',{})
    return id
  }
  const assign=(caseId,adviserId)=>ok(owner,'/assign',{caseId,adviserId})
  const list=async who=>(await ok(who,'/cases')).cases
  const stage=async (who,caseId)=>(await list(who)).find(c=>c.id===caseId)?.stage
  const notices=async who=>(await ok(who,'/notifications')).notifications
  return {call,ok,denied,join,submit,consent,create,grant,assign,list,stage,notices,env}
}

test('an invitation needs owner authorization and acceptance from the correct signed-in account',async t=>{
  const {call,ok,denied,create,join,list}=setup(t)
  const pair=await create('First')
  const member=await join(pair,0)
  const email='friend@example.test'
  const crossSite={...owner,Origin:'https://another-site.test'}
  await denied(crossSite,'/advisers',{email})
  for(const who of [{},member,stranger]){
    await denied(who,'/advisers')
    await denied(who,'/advisers',{email})
    await denied(who,'/accept-adviser',{email})
  }
  assert.equal((await call(owner,'/advisers',{email:'invalid address'})).status,400)
  assert.equal((await call(owner,'/advisers',{email:' OWNER@EXAMPLE.TEST '})).status,400)
  const {id}=await ok(owner,'/advisers',{email:'  Friend@EXAMPLE.TEST  '})
  assert.ok(id)
  assert.equal((await call(owner,'/advisers',{email})).status,409)
  const pending=await ok(friend,'/me')
  assert.equal(pending.pendingAdviser,true)
  assert.ok(!pending.role)
  await denied({'oai-authenticated-user-email':email},'/accept-adviser',{})
  await denied({'oai-authenticated-user-id':'friend-id'},'/accept-adviser',{})
  assert.equal((await ok(owner,'/advisers')).advisers.find(a=>a.id===id).accepted,false)
  await denied(friend,'/cases')
  assert.equal((await call(stranger,'/accept-adviser',{email})).status,403)
  const early=await call(owner,'/assign',{caseId:pair.id,adviserId:id})
  assert.equal(early.status,409,'Pending invitations cannot receive cases')
  await ok(friend,'/accept-adviser',{})
  const account=await ok(friend,'/me')
  assert.equal(account.role,'adviser')
  assert.equal(account.isOwner,false)
  assert.equal((await ok(owner,'/me')).isOwner,true)
  const accepted=(await ok(owner,'/advisers')).advisers.find(a=>a.id===id)
  assert.equal(accepted.accepted,true)
  assert.equal(accepted.email,email)
  assert.deepEqual(await list(friend),[])
  await denied(friend,'/case?caseId='+pair.id)
  const differentId=identity('different-user',email)
  await denied(differentId,'/cases')
  await denied(differentId,'/accept-adviser',{})
  assert.ok(!(await ok(differentId,'/me')).pendingAdviser)
  await denied(friend,'/register',{invite:pair.invites[1],name:'Duplicate role',gender:'F',consent:true})
  for(const who of [friend,member]){
    await denied(who,'/advisers')
    await denied(who,'/advisers',{email:'new@example.test'})
    await denied(who,'/assign',{caseId:pair.id,adviserId:id})
    await denied(who,'/revoke-adviser',{adviserId:id})
    await denied(who,'/cases',{label:'Unauthorized'})
    await denied(who,'/audit?caseId='+pair.id)
  }
})

test('cancelling a pending invitation prevents later acceptance and assignment',async t=>{
  const {ok,denied,create,call}=setup(t)
  const {id}=await ok(owner,'/advisers',{email:'friend@example.test'})
  await ok(owner,'/revoke-adviser',{adviserId:id})
  assert.ok(!(await ok(friend,'/me')).pendingAdviser)
  await denied(friend,'/accept-adviser',{})
  const pair=await create('Owner case')
  assert.equal((await call(owner,'/assign',{caseId:pair.id,adviserId:id})).status,409)
  assert.equal((await ok(owner,'/case?caseId='+pair.id)).case.id,pair.id)
})

test('transferring a couple between advisers moves access without sharing the previous inbox',async t=>{
  const {ok,denied,create,grant,assign,join,notices,list}=setup(t)
  const first=await grant()
  const colleague=identity('colleague-id','colleague@example.test')
  const {id:next}=await ok(owner,'/advisers',{email:'colleague@example.test'})
  await ok(colleague,'/accept-adviser',{})
  const pair=await create('Transfer')
  const caseId=pair.id, readCase='/case?caseId='+caseId
  await assign(caseId,first)
  await join(pair,0)
  const [notice]=await notices(friend)
  assert.equal(notice.caseId,caseId)
  await denied(colleague,readCase)
  await denied(colleague,'/notifications',{id:notice.id})
  await assign(caseId,next)
  await join(pair,1)
  await denied(friend,readCase)
  await denied(friend,'/notifications',{id:notice.id})
  assert.deepEqual(await list(friend),[])
  assert.deepEqual(await notices(friend),[])
  assert.equal((await ok(colleague,readCase)).case.id,caseId)
  const messages=await notices(colleague)
  assert.ok(messages.length)
  assert.ok(messages.every(n=>n.caseId===caseId && n.id!==notice.id))
  await assign(caseId,first)
  const fresh=await notices(friend)
  assert.equal(fresh.length,1)
  assert.equal(fresh[0].kind,'assigned')
  assert.equal(fresh[0].seen,0)
  assert.notEqual(fresh[0].id,notice.id)
  await denied(friend,'/notifications',{id:notice.id})
  await ok(friend,'/notifications',{id:fresh[0].id})
  assert.ok((await notices(friend)).every(n=>n.seen))
  await assign(caseId,next)
  assert.ok(!(await notices(colleague)).some(n=>messages.some(m=>m.id===n.id)))
  await ok(owner,'/revoke-adviser',{adviserId:first})
  assert.equal((await ok(colleague,readCase)).case.id,caseId)
  await ok(owner,'/delete',{caseId})
  await denied(colleague,readCase)
  assert.deepEqual(await notices(colleague),[])
})

test('stage indicators, private case access, notifications and audit follow the assigned adviser',async t=>{
  const {ok,denied,join,submit,consent,create,grant,assign,list,stage,notices}=setup(t)
  const adviserId=await grant()
  const pair=await create('Assigned')
  const caseId=pair.id, readCase='/case?caseId='+caseId
  const second=await create('Owner only')
  await assign(caseId,adviserId)
  assert.deepEqual((await list(friend)).map(c=>c.id),[caseId])
  assert.equal((await list(owner)).length,2)
  assert.equal((await list(owner)).find(c=>c.id===caseId).adviserId,adviserId)
  assert.equal(await stage(friend,caseId),'invited')
  await denied(owner,readCase)
  await denied(friend,'/case?caseId='+second.id)
  await denied(friend,'/delete',{caseId})
  await denied(friend,'/report',{caseId:second.id,report:'Forbidden'})
  await denied(friend,'/audit?caseId='+caseId)
  const [first,last]=[await join(pair,0),await join(pair,1)]
  await join(second,0)
  await denied(first,'/notifications')
  await denied(stranger,'/notifications')
  assert.equal(await stage(friend,caseId),'questionnaire')
  await ok(first,'/answers',{caseId,answers:{q1:{value:0}}})
  assert.ok(!(await ok(friend,readCase)).case.members.some(m=>m.answers),'Draft answers must stay private')
  // Question two depends on the answer to question one. Even a varying total
  // would reveal the first private response to readers of a progress card.
  const cards=async()=>[await list(owner),await list(friend)]
  const before=await cards()
  await ok(first,'/answers',{caseId,answers:{q1:{value:1},q2:{value:1}}})
  assert.deepEqual(await cards(),before,'Private draft choices must not change the progress card')
  await submit(first,caseId)
  assert.equal(await stage(friend,caseId),'questionnaire')
  await submit(last,caseId)
  assert.equal(await stage(friend,caseId),'consent')
  await consent(first,caseId)
  assert.equal(await stage(friend,caseId),'consent')
  await consent(last,caseId)
  assert.equal(await stage(friend,caseId),'ready')
  const authorized=await ok(friend,readCase)
  assert.equal(authorized.case.members[0].answers.q37.custom,'Confidential answer')
  assert.ok(!(await ok(first,readCase)).case.members.some(m=>m.answers))
  assert.ok(!JSON.stringify(await list(owner)).includes('Confidential answer'))
  const updates=await notices(friend)
  assert.ok(updates.length>1,'Assigned adviser should receive progress updates')
  assert.ok(updates.every(n=>n.caseId===caseId&&n.kind))
  assert.ok(!JSON.stringify(updates).includes('Confidential answer'))
  const mine=await notices(owner)
  assert.ok(mine.some(n=>n.caseId===second.id))
  assert.ok(!mine.some(n=>n.caseId===caseId))
  const alert=updates.find(n=>!n.seen)
  assert.ok(alert)
  await denied(owner,'/notifications',{id:alert.id})
  assert.equal((await notices(friend)).find(n=>n.id===alert.id).seen,0)
  await ok(friend,'/notifications',{id:alert.id})
  assert.equal((await notices(friend)).find(n=>n.id===alert.id).seen,1)
  await denied(owner,'/session',{caseId,action:'start',topic:'Private discussion'})
  await ok(friend,'/session',{caseId,action:'start',topic:'Private discussion'})
  assert.equal(await stage(friend,caseId),'session')
  const epoch=(await ok(friend,readCase)).case.active
  await denied(owner,'/signals?caseId='+caseId+'&epoch='+epoch)
  await ok(friend,'/signals?caseId='+caseId+'&epoch='+epoch)
  await ok(friend,'/session',{caseId,epoch,action:'end'})
  assert.equal(await stage(friend,caseId),'review')
  await denied(owner,'/report',{caseId,report:'Unauthorized'})
  await ok(friend,'/report',{caseId,report:'Private report contents'})
  assert.equal((await ok(last,readCase)).case.report,'Private report contents')
  assert.equal(await stage(friend,caseId),'report')
  await ok(first,'/survey',{caseId,rating:8,community:7})
  assert.equal((await ok(last,readCase)).self.rating,null)
  assert.equal((await ok(last,readCase)).self.community,null)
  assert.equal(await stage(friend,caseId),'report')
  await ok(last,'/survey',{caseId,rating:9,community:8})
  assert.equal(await stage(friend,caseId),'complete')
  for(const [who,rating,community] of [[first,8,7],[last,9,8]]){
    const result=await ok(who,readCase)
    assert.equal(result.self.rating,rating)
    assert.equal(result.self.community,community)
    assert.doesNotMatch(JSON.stringify(result.case),/"(rating|community|rated)":/)
  }
  const {events}=await ok(owner,'/audit?caseId='+caseId)
  assert.ok(events.some(ev=>ev.kind==='assigned'&&ev.actor==='owner@example.test'))
  for(const kind of ['opened','started','ended','report'])assert.ok(events.some(ev=>ev.kind===kind&&ev.actor==='friend@example.test'),kind)
  assert.equal(events.filter(ev=>ev.kind==='opened').length,1,'Automatic refreshes should not flood the audit history')
  const inbox=await notices(friend)
  assert.ok(inbox.some(n=>n.kind==='complete'))
  assert.ok(!inbox.some(n=>n.kind==='opened'))
  const summary=JSON.stringify([events,await list(owner),await list(friend),inbox])
  assert.doesNotMatch(summary,/"(rating|community|rated)":/)
  assert.doesNotMatch(JSON.stringify(await ok(friend,readCase)),/"(rating|community|rated)":/)
  for(const content of ['Confidential answer','Private report contents',...pair.invites])assert.ok(!summary.includes(content))
})

test('a transfer keeps questionnaires but requires new approvals and stops the previous call',async t=>{
  const {ok,call,denied,join,submit,consent,create,grant,assign,stage,notices}=setup(t)
  const adviserId=await grant()
  const pair=await create('Changing advisers')
  const caseId=pair.id, readCase='/case?caseId='+caseId
  const participants=[await join(pair,0),await join(pair,1)]
  for(const participant of participants){
    await submit(participant,caseId)
    await consent(participant,caseId)
  }
  const start={caseId,action:'start',topic:'Private topic'}
  await ok(owner,'/session',start)
  const epoch=(await ok(owner,readCase)).case.active
  const signalPath='/signals?caseId='+caseId+'&epoch='+epoch
  for(const participant of participants){
    await ok(participant,'/speech',{caseId,epoch,allow:true})
    await ok(participant,signalPath)
  }
  await ok(participants[0],'/signals',{caseId,epoch,to:'adviser',payload:{hello:true}})
  assert.equal((await ok(owner,signalPath)).speechAllowed,true)
  await denied(owner,'/delete',{caseId})
  assert.equal((await call(owner,'/assign',{caseId,adviserId:null})).status,409)
  assert.equal((await ok(owner,readCase)).case.active,epoch)
  await assign(caseId,adviserId)
  await denied(owner,signalPath)
  assert.equal((await call(friend,signalPath)).status,409)
  const after=(await ok(friend,readCase)).case
  assert.equal(after.active,0)
  assert.equal(after.topic,'')
  assert.deepEqual(after.roster,[])
  assert.equal(after.ready,false)
  assert.equal(after.speechAllowed,false)
  assert.ok(after.members.every(m=>m.submitted&&!m.consent&&!m.guardian))
  assert.ok(after.members.every(m=>m.answers.q37.custom==='Confidential answer'))
  assert.equal(await stage(friend,caseId),'consent')
  assert.deepEqual(await notices(owner),[])
  for(const participant of participants){
    const {self}=await ok(participant,readCase)
    assert.ok(self.submitted&&!self.speechConsent&&!self.guardian&&!self.consent)
    assert.equal((await call(friend,'/session',start)).status,409)
    await consent(participant,caseId)
  }
  assert.equal(await stage(friend,caseId),'ready')
  await ok(friend,'/session',start)
  const newer=(await ok(friend,readCase)).case.active
  const fresh=await ok(friend,'/signals?caseId='+caseId+'&epoch='+newer)
  assert.equal(fresh.speechAllowed,false)
  assert.deepEqual(fresh.signals,[])
  await ok(friend,'/session',{caseId,action:'end',epoch:newer})
  await assign(caseId,null)
  assert.equal(await stage(owner,caseId),'consent')
  for(const participant of participants)await consent(participant,caseId)
  assert.equal(await stage(owner,caseId),'ready')
})

test('removing an assignment and revoking a live adviser cut off reads, signaling and writes',async t=>{
  const {ok,denied,join,submit,consent,create,grant,assign,list,notices}=setup(t)
  const adviserId=await grant()
  const pair=await create('Active')
  const second=await create('Another case')
  const caseId=pair.id, readCase='/case?caseId='+caseId
  await assign(caseId,adviserId)
  await assign(second.id,adviserId)
  await assign(second.id,null)
  await denied(friend,'/case?caseId='+second.id)
  assert.ok(!(await notices(friend)).some(n=>n.caseId===second.id))
  await assign(second.id,adviserId)
  for(const slot of [0,1]){
    const person=await join(pair,slot)
    await submit(person,caseId)
    await consent(person,caseId)
  }
  await ok(friend,'/session',{caseId,action:'start',topic:'Family'})
  const {active:epoch,members}=(await ok(friend,readCase)).case
  const signals='/signals?caseId='+caseId+'&epoch='+epoch
  await ok(friend,signals)
  await ok(owner,'/revoke-adviser',{adviserId})
  const identityAfter=await ok(friend,'/me')
  assert.ok(!identityAfter.role&&!identityAfter.pendingAdviser)
  for(const path of ['/cases',readCase,signals,'/notifications'])await denied(friend,path)
  await denied(friend,'/signals',{caseId,epoch,to:members[0].id,payload:{hello:true}})
  await denied(friend,'/report',{caseId,report:'Stale report'})
  await denied(friend,'/session',{caseId,action:'topic',epoch,topic:'Stale topic'})
  await denied(friend,'/session',{caseId,action:'start',topic:'Stale request'})
  assert.ok((await list(owner)).every(c=>!c.adviserId))
  assert.equal((await ok(owner,readCase)).case.active,0)
  assert.equal((await ok(owner,'/case?caseId='+second.id)).case.id,second.id)
})


test('relay credentials require an active assigned session and never expose the provider secret',async t=>{
 const {env,call,ok,denied,create,join,submit,consent,grant,assign}=setup(t)
 const pair=await create('Audio'),other=await create('Isolated')
 const a=await join(pair,0),b=await join(pair,1),outsider=await join(other,0)
 const adviserId=await grant()
 let upstreamCalls=0
 let response={iceServers:[{urls:['turns:turn.cloudflare.com:443?transport=tcp'],username:'short-lived',credential:'temporary-password'}]}
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  upstreamCalls++
  assert.equal(url,'https://rtc.live.cloudflare.com/v1/turn/keys/'+'a'.repeat(32)+'/credentials/generate-ice-servers')
  assert.equal(options.headers.Authorization,'Bearer synthetic-provider-secret')
  assert.deepEqual(JSON.parse(options.body),{ttl:3600})
  assert.equal(options.redirect,'error')
  return Response.json(response,{status:201})
 })
 const cold='/ice?caseId='+pair.id+'&epoch=0'
 assert.equal((await call(a,cold)).status,409)
 for(const who of [a,b]){await submit(who,pair.id);await consent(who,pair.id)}
 await ok(owner,'/session',{caseId:pair.id,action:'start',topic:'Audio check'})
 const epoch=(await ok(a,'/case?caseId='+pair.id)).case.active
 const route='/ice?caseId='+pair.id+'&epoch='+epoch
 await denied({},route);await denied(outsider,route);await denied(friend,route)
 assert.equal((await call(a,route.replace(String(epoch),String(epoch-1)))).status,409)
 assert.equal((await ok(a,route)).relayAvailable,false)
 assert.equal(upstreamCalls,0)
 env.WIFAQ_TURN_KEY_ID='a'.repeat(32)
 env.WIFAQ_TURN_KEY_SECRET='synthetic-provider-secret'
 const configured=await ok(owner,route)
 assert.equal(configured.relayAvailable,true)
 assert.equal(configured.iceServers[0].credential,'temporary-password')
 assert.ok(!JSON.stringify(configured).includes('synthetic-provider-secret'))
 assert.equal(upstreamCalls,1)
 response={iceServers:[{urls:'turn:untrusted.test:3478',username:'short-lived',credential:'test'}]}
 const invalid=await call(a,route)
 assert.equal(invalid.status,503)
 assert.equal((await invalid.json()).error,'relay')
 await assign(pair.id,adviserId)
 await denied(owner,route)
 assert.equal((await call(friend,route)).status,409)
 assert.equal(upstreamCalls,2,'A transferred session cannot issue more credentials')
})


test('case cards expose only the current overall chemistry to the assigned adviser',async t=>{
 const {ok,denied,create,join,list,grant,assign,notices}=setup(t)
 const adviserId=await grant()
 for(const [id,values,expected] of [['q34',[0,1],60],['q24',[0,2],0],[null,[],null]]){
  const pair=await create('Card '+id)
  const card=async who=>(await list(who)).find(c=>c.id===pair.id)
  for(const slot of [0,1]){
   const member=await join(pair,slot)
   const answers=Object.fromEntries(questions.map(q=>[q.id,{value:'custom',custom:'Confidential answer'}]))
   if(id)answers[id]={value:values[slot]}
   await ok(member,'/answers',{caseId:pair.id,answers})
   assert.equal((await card(owner)).chemistryPercent,null,'No comparison before both submissions')
   await ok(member,'/answers',{caseId:pair.id,answers,submit:true})
   await denied(member,'/cases')
  }
  const ownCard=await card(owner)
  assert.equal(ownCard.chemistryPercent,expected)
  assert.equal(ownCard.chemistryPercent,(await ok(owner,'/case?caseId='+pair.id)).case.chemistry.overall)
  assert.doesNotMatch(JSON.stringify(ownCard),/Confidential answer|"(answers|inputs|choices|chemistry|agree|minor|differ|clarify)":/)
  await assign(pair.id,adviserId)
  assert.ok(!('chemistryPercent' in await card(owner)))
  assert.equal((await card(friend)).chemistryPercent,expected)
  assert.doesNotMatch(JSON.stringify(await notices(friend)),/chemistryPercent|Confidential answer/)
  await assign(pair.id,null)
  assert.equal(await card(friend),undefined)
  assert.equal((await card(owner)).chemistryPercent,expected)
 }
})

test('chemistry stays adviser-only until publication and shared summaries never reveal answers',async t=>{
 const {ok,call,denied,create,join,submit,grant,assign}=setup(t)
 const pair=await create('Chemistry'),other=await create('Other')
 const a=await join(pair,0),b=await join(pair,1),outsider=await join(other,0)
 const id=pair.id,route='/case?caseId='+id
 assert.equal((await ok(owner,route)).case.chemistry,null)
 assert.equal((await call(owner,'/chemistry',{caseId:id,publish:true})).status,409)
 await submit(a,id)
 assert.equal((await ok(owner,route)).case.chemistry,null)
 await submit(b,id)
 const privateCase=(await ok(owner,route)).case
 assert.equal(privateCase.chemistry.overall,100)
 assert.equal(privateCase.chemistryPublished,false)
 for(const who of [a,b]){
  const c=(await ok(who,route)).case
  assert.equal(c.chemistry,null)
  assert.ok(c.members.every(m=>!m.answers))
  await denied(who,'/chemistry',{caseId:id,publish:true})
 }
 await denied(outsider,route)
 await denied(outsider,'/chemistry',{caseId:id,publish:true})
 await denied({},'/chemistry',{caseId:id,publish:true})
 await ok(owner,'/chemistry',{caseId:id,publish:true,overall:0,answers:'Untrusted client data'})
 const ca=(await ok(a,route)).case,cb=(await ok(b,route)).case
 assert.deepEqual(ca.chemistry,cb.chemistry)
 assert.equal(ca.chemistry.overall,100,'Only the server computes the shared percentage')
 assert.equal(ca.closed,0,'Publication does not finish the case')
 assert.ok(!JSON.stringify(ca.chemistry).includes('Confidential answer'))
 assert.ok(ca.members.every(m=>!m.answers))
 const cards=(await ok(owner,'/cases')).cases
 assert.equal(cards.find(c=>c.id===id).chemistryPercent,100)
 assert.equal(cards.find(c=>c.id===other.id).chemistryPercent,null)
 assert.doesNotMatch(JSON.stringify(cards),/"(chemistry|answers|choices|agree|minor|differ|clarify)":/)
 await ok(owner,'/chemistry',{caseId:id,publish:false})
 assert.equal((await ok(b,route)).case.chemistry,null)
 assert.equal((await ok(owner,route)).case.chemistry.overall,100)
 const adviserId=await grant()
 await assign(id,adviserId)
 await denied(owner,'/chemistry',{caseId:id,publish:true})
 await ok(friend,'/chemistry',{caseId:id,publish:true})
 assert.equal((await ok(a,route)).case.chemistry.overall,100)
 await ok(friend,'/chemistry',{caseId:id,publish:false})
 const events=(await ok(owner,'/audit?caseId='+id)).events
 assert.ok(events.some(e=>e.kind==='chemistry_published'&&e.actor==='friend@example.test'))
 assert.ok(events.some(e=>e.kind==='chemistry_hidden'))
})


test('graded chemistry requires adviser republication before an earlier shared result changes',async t=>{
 const {ok,env,create,join,submit}=setup(t)
 const pair=await create('Previously published')
 const a=await join(pair,0),b=await join(pair,1),route='/case?caseId='+pair.id
 for(const who of [a,b])await submit(who,pair.id)
 const earlier={version:1,overall:42,compared:10,agree:[],differ:[],clarify:[]}
 await env.DB.prepare('UPDATE pilot_cases SET chemistry=?,chemistry_published=1,chemistry_time=123 WHERE id=?').bind(JSON.stringify(earlier),pair.id).run()
 const adviser=(await ok(owner,route)).case
 assert.equal(adviser.chemistry.version,2)
 assert.equal(adviser.chemistryNeedsUpdate,true)
 assert.equal(adviser.chemistry.overall,100)
 assert.equal((await ok(owner,'/cases')).cases[0].chemistryPercent,100,'The adviser card uses the current private score, even when participants still see the earlier one')
 for(const who of [a,b]){
  const visible=(await ok(who,route)).case
  assert.deepEqual(visible.chemistry,earlier)
  assert.equal(visible.chemistryTime,123)
 }
 await ok(owner,'/chemistry',{caseId:pair.id,publish:true})
 assert.equal((await ok(owner,route)).case.chemistryNeedsUpdate,false)
 const nextA=(await ok(a,route)).case.chemistry,nextB=(await ok(b,route)).case.chemistry
 assert.equal(nextA.version,2)
 assert.equal(nextA.overall,100)
 assert.deepEqual(nextA,nextB)
 assert.ok(nextA.agree.every(r=>r.score===100))
 assert.ok(!JSON.stringify(nextA).includes('Confidential answer'))
})
