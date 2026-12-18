// Private pilot: independent server-authorized cases, no client role switching.
import catalog from './questions.json' with {type:'json'}
import guideTools from './pilot-guide.js'
const {chemistrySummary}=guideTools
const scoreQuestionIds=JSON.stringify(catalog.filter(q=>['C','D'].includes(q.type)&&q.section!=='health'&&q.scoring!=='private').map(q=>q.id))
const safeHeaders={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}
const reply=(data,status=200,headers={})=>Response.json(data,{status,headers:{...safeHeaders,...headers}})
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('')
const secret=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('')
const clean=(s,n=40)=>typeof s==='string'?s.trim().replace(/[\u0000-\u001f\u007f]/g,'').slice(0,n):''
const cookie=(token,age=259200)=>`__Host-wifaq-pilot=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`
const normalizeEmail=v=>typeof v==='string'?v.trim().toLowerCase():''
function stageOf(c){
 if(c.closed)return c.members.every(m=>m.rated)?'complete':'report'
 if(c.active)return 'session'
 if(!c.members.every(m=>m.name))return 'invited'
 if(!c.members.every(m=>m.submitted))return 'questionnaire'
 if(!c.members.every(m=>m.consent&&m.guardian))return 'consent'
 return c.reviewed?'review':'ready'
}
const visible=(q,answers)=>!q.show_if||answers.q1?.value!==0
const validAnswers=a=>a&&typeof a==='object'&&!Array.isArray(a)&&Object.keys(a).every(k=>catalog.some(q=>q.id===k))&&Object.entries(a).every(([id,v])=>{const q=catalog.find(x=>x.id===id);return v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>['value','custom'].includes(k))&&(Number.isInteger(v.value)&&v.value>=0&&v.value<q.options.length||v.value==='custom'&&typeof v.custom==='string'&&v.custom.trim().length>0&&v.custom.length<=500)})
export async function pilot(request,env){
 const url=new URL(request.url),route=url.pathname.slice('/api/pilot'.length)||'/me',db=env.DB,now=Math.floor(Date.now()/1000)
 const stmt=(sql,...v)=>db.prepare(sql).bind(...v),all=async(sql,...v)=>(await stmt(sql,...v).all()).results
 const fail=(code,status)=>reply({error:code},status)
 const origin=request.headers.get('Origin'),site=request.headers.get('Sec-Fetch-Site')
 if(origin&&origin!==url.origin||site&&!['same-origin','none'].includes(site))return fail('origin',403)
 if(!['GET','POST'].includes(request.method))return fail('method',405)
 let body={}
 if(request.method==='POST'){
  if(origin!==url.origin||!request.headers.get('Content-Type')?.startsWith('application/json'))return fail('origin',403)
  if(Number(request.headers.get('Content-Length'))>40000)return fail('size',413)
  let raw='',size=0;const decoder=new TextDecoder('utf-8',{fatal:true})
  try{const reader=request.body.getReader();for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>40000){await reader.cancel();return fail('size',413)}raw+=decoder.decode(value,{stream:true})}body=JSON.parse(raw+decoder.decode());if(!body||Array.isArray(body)||typeof body!=='object')return fail('input',400)}catch{return fail('input',400)}
 }
 const sensitive=['/register','/login'].includes(route)
 const budget=await hash('pilot|'+(sensitive?'auth':route==='/ice'?'ice':'app')+'|'+Math.floor(now/60)+'|'+(request.headers.get('CF-Connecting-IP')||'unknown'))
 const hits=await stmt('INSERT INTO feedback_limits(bucket,hits,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits',budget,now+120).first()
 if(hits.hits>(sensitive?20:route==='/ice'?12:300))return reply({error:'rate'},429,{'Retry-After':'60'})
 // Bounded retention: trials expire after 30 days; credentials/invitations after 7 days.
 await db.batch([stmt('DELETE FROM pilot_signals WHERE expires<?',now),stmt('DELETE FROM pilot_sessions WHERE expires<?',now),stmt('DELETE FROM feedback_limits WHERE expires<?',now),stmt('DELETE FROM pilot_presence WHERE case_id IN(SELECT id FROM pilot_cases WHERE expires<?)',now),stmt('DELETE FROM pilot_sessions WHERE member_id IN(SELECT m.id FROM pilot_members m JOIN pilot_cases c ON c.id=m.case_id WHERE c.expires<?)',now),stmt('DELETE FROM pilot_signals WHERE case_id IN(SELECT id FROM pilot_cases WHERE expires<?)',now),stmt('DELETE FROM pilot_members WHERE case_id IN(SELECT id FROM pilot_cases WHERE expires<?)',now),stmt('DELETE FROM pilot_events WHERE case_id IN(SELECT id FROM pilot_cases WHERE expires<?)',now),stmt('DELETE FROM pilot_cases WHERE expires<?',now)])
 // The host supplies both headers. Never accept an identity or role from a form.
 const user=request.headers.get('oai-authenticated-user-id'),email=normalizeEmail(request.headers.get('oai-authenticated-user-email'))
 const owner=user&&email&&email===normalizeEmail(env.WIFAQ_ADVISER_EMAIL)?user:null
 const grant=!owner&&user&&email&&env.WIFAQ_ADVISER_EMAIL?await stmt('SELECT id,owner,user_id FROM pilot_advisers WHERE email=?',email).first():null
 const delegate=user&&grant?.user_id===user?grant:null
 const staff=!!(owner||delegate),workspace=owner||delegate?.owner,assignee=delegate?.id??null
 const post=request.method==='POST'
 // Each transfer begins a new inbox, including a transfer back to an earlier adviser.
 const event=(caseId,kind,actor=null)=>stmt('INSERT INTO pilot_events(case_id,assignment,kind,created,actor) SELECT id,assignment,?,?,? FROM pilot_cases WHERE id=?',kind,now,actor,caseId)
 if(staff&&['/login','/register'].includes(route))return fail('permission',403)
 if(route==='/accept-adviser'&&post){
  if(!grant||grant.user_id||!user)return fail('permission',403)
  const accepted=await stmt('UPDATE OR IGNORE pilot_advisers SET user_id=? WHERE id=? AND email=? AND user_id IS NULL RETURNING id',user,grant.id,email).first()
  return accepted?reply({ok:true}):fail('permission',403)
 }
 const rawToken=request.headers.get('Cookie')?.match(/(?:^|; )__Host-wifaq-pilot=([a-f0-9]{48})(?:;|$)/)?.[1]
 const member=!staff&&rawToken?await stmt('SELECT m.* FROM pilot_members m JOIN pilot_sessions s ON s.member_id=m.id JOIN pilot_cases c ON c.id=m.case_id WHERE s.token_hash=? AND s.expires>? AND c.expires>?',await hash(rawToken),now,now).first():null
 const startSession=async m=>{const token=secret();await stmt('INSERT INTO pilot_sessions(token_hash,member_id,expires) VALUES(?,?,?)',await hash(token),m.id,now+259200).run();return cookie(token)}
 if(route==='/register'&&request.method==='POST'){
  if(typeof body.invite!=='string'||!/^[a-f0-9]{48}$/.test(body.invite)||!clean(body.name)||!['M','F'].includes(body.gender)||body.consent!==true)return fail('input',400)
  const m=await stmt('SELECT m.* FROM pilot_members m JOIN pilot_cases c ON c.id=m.case_id WHERE m.invite_hash=? AND m.name IS NULL AND c.created>? AND c.closed=0',await hash(body.invite),now-604800).first()
  if(!m)return fail('invite',409)
  const key=secret(),changed=await stmt('UPDATE pilot_members SET name=?,gender=?,login_hash=? WHERE id=? AND name IS NULL RETURNING id',clean(body.name),body.gender,await hash(key),m.id).first()
  if(!changed)return fail('invite',409)
  await event(m.case_id,'joined').run()
  return reply({ok:true,returnCode:key},201,{'Set-Cookie':await startSession(m)})
 }
 if(route==='/login'&&request.method==='POST'){
  if(typeof body.code!=='string'||!/^[a-f0-9]{48}$/.test(body.code))return fail('login',401)
  const m=await stmt('SELECT m.* FROM pilot_members m JOIN pilot_cases c ON c.id=m.case_id WHERE m.login_hash=? AND c.expires>?',await hash(body.code),now).first()
  if(!m)return fail('login',401)
  return reply({ok:true},200,{'Set-Cookie':await startSession(m)})
 }
 if(route==='/logout'&&request.method==='POST'){
  if(rawToken)await stmt('DELETE FROM pilot_sessions WHERE token_hash=?',await hash(rawToken)).run()
  return reply({ok:true},200,{'Set-Cookie':cookie('',0)})
 }
 if(route==='/me'&&!post)return reply({
  role:staff?'adviser':member?'participant':null,signedIn:!!user,
  ...(staff?{isOwner:!!owner}:{}),...(grant&&!grant.user_id?{pendingAdviser:true}:{}),
  ...(member?{member:{id:member.id,name:member.name,gender:member.gender,caseId:member.case_id}}:{})
 })
 if(!staff&&!member)return fail('signin',401)
 const caseId=clean(body.caseId||url.searchParams.get('caseId'),60)
 if(route==='/advisers'){
  if(!owner)return fail('permission',403)
  if(!post){
   const rows=await all('SELECT id,email,user_id IS NOT NULL AS accepted FROM pilot_advisers WHERE owner=? ORDER BY created DESC',owner)
   return reply({advisers:rows.map(a=>({...a,accepted:!!a.accepted}))})
  }
  const address=normalizeEmail(body.email)
  if(address===email||address.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address))return fail('address',400)
  const id=crypto.randomUUID()
  const created=await stmt('INSERT OR IGNORE INTO pilot_advisers(id,owner,email,created) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM pilot_advisers WHERE owner=?)<20 RETURNING id',id,owner,address,now,owner).first()
  return created?reply({id},201):fail('duplicate',409)
 }
 if(post&&['/assign','/revoke-adviser'].includes(route)){
  if(!owner)return fail('permission',403)
  const revoke=route==='/revoke-adviser'
  const target=body.adviserId
  if((revoke||target!==null)&&(!target||typeof target!=='string'||target.length>60))return fail('input',400)
  const next=revoke?null:target
  // Repeat the accepted-grant check inside the transaction so concurrent revocation
  // cannot reassign a case. Reset call access without losing questionnaire progress.
  const filter=revoke?'owner=? AND adviser_id=?':`owner=? AND id=? AND adviser_id IS NOT ?
    AND (? IS NULL OR EXISTS(SELECT 1 FROM pilot_advisers a WHERE a.id=? AND a.owner=? AND a.user_id IS NOT NULL))`
  const args=revoke?[owner,target]:[owner,caseId,target,target,target,owner]
  const affected=`SELECT id FROM pilot_cases WHERE ${filter}`
  const ops=[
   stmt(`DELETE FROM pilot_signals WHERE case_id IN(${affected})`,...args),
   stmt(`DELETE FROM pilot_presence WHERE case_id IN(${affected})`,...args),
   stmt(`UPDATE pilot_members SET consent=0,guardian=0,speech_epoch=0 WHERE case_id IN(${affected} AND closed=0)`,...args),
   stmt(`INSERT INTO pilot_events(case_id,assignment,kind,created,actor) SELECT id,assignment+1,?,?,? FROM pilot_cases WHERE ${filter}`,revoke?'revoked':'assigned',now,email,...args),
   stmt(`UPDATE pilot_cases SET adviser_id=?,assignment=assignment+1,active=0,topic='',reviewed=0 WHERE ${filter}`,next,...args)
  ]
  if(revoke)ops.push(stmt('DELETE FROM pilot_advisers WHERE owner=? AND id=?',owner,target))
  const result=(await db.batch(ops)).at(-1)
  return (result.meta?.changes??result.changes)?reply({ok:true}):fail('unavailable',409)
 }
 if(route==='/audit'&&!post){
  if(!owner)return fail('permission',403)
  const owned=await stmt('SELECT id FROM pilot_cases WHERE owner=? AND id=?',owner,caseId).first()
  if(!owned)return fail('permission',403)
  return reply({events:await all('SELECT kind,actor,created FROM pilot_events WHERE case_id=? AND actor IS NOT NULL ORDER BY id DESC LIMIT 100',caseId)})
 }
 if(route==='/notifications'){
  if(!staff)return fail('permission',403)
  const scope='c.owner=? AND c.adviser_id IS ? AND c.expires>?'
  if(post){
   const id=Number(body.id)
   if(!Number.isSafeInteger(id)||id<=0)return fail('input',400)
   const seen=await stmt(`UPDATE pilot_events SET seen=1 WHERE id=? AND kind!='opened' AND EXISTS(
    SELECT 1 FROM pilot_cases c WHERE c.id=pilot_events.case_id AND c.assignment=pilot_events.assignment AND ${scope}) RETURNING id`,id,workspace,assignee,now).first()
   return seen?reply({ok:true}):fail('permission',403)
  }
  return reply({notifications:await all(`SELECT e.id,c.id AS caseId,c.label,e.kind,e.created,e.seen
    FROM pilot_cases c JOIN pilot_events e ON e.case_id=c.id AND e.assignment=c.assignment
    WHERE ${scope} AND e.kind!='opened' ORDER BY e.id DESC LIMIT 100`,workspace,assignee,now)})
 }
 if(route==='/cases'&&!post){
  if(!staff)return fail('permission',403)
  // Read only numeric comparison choices for fully submitted cases assigned to
  // this adviser. Keep those inputs separate from the returned progress cards.
  const rows=await all(`SELECT c.id,c.label,c.created,c.expires,c.active,c.closed,c.reviewed,c.adviser_id AS adviserId,
   m.name,m.submitted,m.consent,m.guardian,m.rating IS NOT NULL AS rated,
   m.answers!='{}' AS started,
   CASE WHEN c.adviser_id IS ? AND m.submitted=1 AND EXISTS(
     SELECT 1 FROM pilot_members other WHERE other.case_id=c.id AND other.slot!=m.slot AND other.submitted=1
   ) THEN (
     SELECT json_group_object(q.key,json_object('value',json_extract(q.value,'$.value')))
     FROM json_each(m.answers) q WHERE q.key IN (SELECT value FROM json_each(?))
     AND json_type(q.value,'$.value')='integer'
   ) END AS choices
   FROM pilot_cases c JOIN pilot_members m ON c.id=m.case_id
   WHERE c.owner=? AND (?=1 OR c.adviser_id=?) AND c.expires>? ORDER BY c.created DESC,c.id,m.slot`,assignee,scoreQuestionIds,workspace,Number(!!owner),assignee,now)
  const groups=new Map()
  for(const {name,submitted,consent,guardian,rated,started,choices,...c} of rows){
   if(!groups.has(c.id))groups.set(c.id,{card:{...c,assignedToMe:c.adviserId===assignee,members:[]},inputs:[]})
   const {card,inputs}=groups.get(c.id)
   card.members.push({name,submitted,consent,guardian,rated,started})
   if(choices)inputs.push({submitted,answers:JSON.parse(choices)})
  }
  const cases=Array.from(groups.values(),({card,inputs})=>{
   card.stage=stageOf(card)
   delete card.reviewed
   for(const m of card.members)delete m.rated
   if(card.assignedToMe)card.chemistryPercent=chemistrySummary(catalog,inputs)?.overall??null
   return card
  })
  return reply({cases})
 }
 if(route==='/cases'&&request.method==='POST'){
  if(!owner)return fail('permission',403)
  const label=clean(body.label)||'Couple',id=crypto.randomUUID(),invites=[secret(),secret()]
  const existing=await stmt('SELECT count(*) AS n FROM pilot_cases WHERE owner=?',owner).first()
  if(existing.n>=20)return fail('capacity',409)
  const hashes=await Promise.all(invites.map(hash))
  await db.batch([stmt('INSERT INTO pilot_cases(id,owner,label,created,expires) VALUES(?,?,?,?,?)',id,owner,label,now,now+2592000),...hashes.map((v,i)=>stmt('INSERT INTO pilot_members(id,case_id,slot,invite_hash) VALUES(?,?,?,?)',crypto.randomUUID(),id,i,v))])
  return reply({id,invites},201)
 }
 const c=await stmt('SELECT * FROM pilot_cases WHERE id=? AND expires>?',caseId,now).first()
 if(!c||(staff?c.owner!==workspace:member.case_id!==caseId))return fail('permission',403)
 if(post&&route==='/delete'){
  if(!owner||c.active)return fail('permission',403)
  const result=await stmt('DELETE FROM pilot_cases WHERE id=? AND owner=? AND active=0 RETURNING id',caseId,owner).first()
  return result?reply({ok:true}):fail('locked',409)
 }
 if(staff&&c.adviser_id!==assignee)return fail('permission',403)
 if(route==='/final-step'&&post){
  if(staff)return fail('permission',403)
  if(!c.closed)return fail('locked',409)
  if(!member.final_seen)await stmt('UPDATE pilot_members SET final_seen=1 WHERE id=? AND case_id=? AND final_seen=0',member.id,caseId).run()
  return reply({ok:true})
 }
 const actor=staff?'adviser':member.id
 const members=await all('SELECT * FROM pilot_members WHERE case_id=? ORDER BY slot',caseId)
 const ready=members.length===2&&members.every(m=>m.submitted&&m.consent&&m.guardian)
 const speechAllowed=Boolean(c.active && ready && members.every(m=>m.speech_epoch===c.active))
 if(route==='/ice'&&!post){
  if(!c.active||!ready||Number(url.searchParams.get('epoch'))!==c.active)return fail('session',409)
  const stun={urls:'stun:stun.cloudflare.com:3478'}
  const key=env.WIFAQ_TURN_KEY_ID,secret=env.WIFAQ_TURN_KEY_SECRET
  if(!key&&!secret)return reply({iceServers:[stun],relayAvailable:false})
  if(typeof key!=='string'||!/^[a-f0-9]{32}$/i.test(key)||typeof secret!=='string'||!secret)return fail('relay',503)
  try{
   const upstream=await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/'+key+'/credentials/generate-ice-servers',{
    method:'POST',headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json'},
    body:JSON.stringify({ttl:3600}),signal:AbortSignal.timeout(8000),redirect:'error'
   })
   if(!upstream.ok)return fail('relay',503)
   const result=await upstream.json(),servers=result.iceServers
   const allowed=/^(?:stun:stun|turns?:turn)\.cloudflare\.com(?::\d{1,5})?(?:\?transport=(?:udp|tcp))?$/
   if(!Array.isArray(servers)||servers.length>8||!servers.every(server=>{
    const urls=typeof server.urls==='string'?[server.urls]:server.urls
    return Array.isArray(urls)&&urls.length>0&&urls.length<=12&&urls.every(u=>typeof u==='string'&&allowed.test(u))
   })||!servers.some(server=>(typeof server.urls==='string'?[server.urls]:server.urls).some(u=>u.startsWith('turn'))&&typeof server.username==='string'&&typeof server.credential==='string'))return fail('relay',503)
   // Recheck transfer, withdrawal and revocation after contacting the provider.
   const valid=await stmt('SELECT id FROM pilot_cases WHERE id=? AND assignment=? AND active=? AND (SELECT count(*) FROM pilot_members WHERE case_id=? AND consent=1 AND guardian=1)=2',caseId,c.assignment,c.active,caseId).first()
   if(!valid)return fail('session',409)
   return reply({iceServers:servers.map(({urls,username,credential})=>({urls,...(username?{username}:{}),...(credential?{credential}:{})})),relayAvailable:true})
  }catch{return fail('relay',503)}
 }
 if(route==='/case'&&request.method==='GET'){
  const roster=await all('SELECT actor,seen FROM pilot_presence WHERE case_id=? AND seen>?',caseId,now-20)
  if(staff){
   const valid=await stmt('SELECT id FROM pilot_cases WHERE id=? AND assignment=? AND adviser_id IS ?',caseId,c.assignment,assignee).first()
   if(!valid)return fail('permission',403)
   // One audit entry for an open, without one entry per four-second refresh.
   await stmt(`INSERT INTO pilot_events(case_id,assignment,kind,created,actor)
    SELECT id,assignment,'opened',?,? FROM pilot_cases WHERE id=? AND assignment=? AND NOT EXISTS(
    SELECT 1 FROM pilot_events WHERE case_id=? AND assignment=? AND kind='opened' AND actor=? AND created>?)`,
    now,email,caseId,c.assignment,caseId,c.assignment,email,now-60).run()
  }
  const publicCase={id:c.id,assignment:c.assignment,label:c.label,active:c.active,topic:c.topic,report:c.report,closed:c.closed,expires:c.expires,ready,roster:roster.map(r=>r.actor),members:members.map(m=>({id:m.id,name:m.name,gender:m.gender,submitted:!!m.submitted,consent:!!m.consent,guardian:!!m.guardian,...(staff&&m.submitted?{answers:JSON.parse(m.answers)}:{})}))}
  const publishedChemistry=c.chemistry_published?JSON.parse(c.chemistry):null
  publicCase.chemistry=staff?chemistrySummary(catalog,members.map(m=>({...m,answers:JSON.parse(m.answers)}))):publishedChemistry
  if(staff)publicCase.chemistryNeedsUpdate=!!publishedChemistry&&publishedChemistry.version!==publicCase.chemistry?.version
  publicCase.chemistryPublished=!!c.chemistry_published
  publicCase.chemistryTime=c.chemistry_published?c.chemistry_time:0
  publicCase.speechAllowed=speechAllowed
  return reply({case:publicCase,...(!staff?{self:{answers:JSON.parse(member.answers),submitted:!!member.submitted,consent:!!member.consent,guardian:!!member.guardian,speechConsent:Boolean(c.active&&member.speech_epoch===c.active),finalSeen:!!member.final_seen,rating:member.rating,community:member.community}}:{})})
 }
 if(request.method!=='POST'&&route!=='/signals')return fail('method',405)
 if(route==='/answers'){
  if(staff||member.submitted||c.closed)return fail('locked',409)
  if(!validAnswers(body.answers))return fail('input',400)
  if(body.submit===true&&!catalog.filter(q=>visible(q,body.answers)).every(q=>body.answers[q.id]))return fail('incomplete',400)
  const changed=await stmt('UPDATE pilot_members SET answers=?,submitted=? WHERE id=? AND submitted=0 RETURNING id',JSON.stringify(body.answers),body.submit===true?1:0,member.id).first()
  if(!changed)return fail('locked',409)
  if(body.submit===true){
   await event(caseId,'submitted').run()
   // A participant may record both approvals before finishing the questionnaire.
   if(member.consent&&member.guardian)await stmt(`INSERT INTO pilot_events(case_id,assignment,kind,created)
    SELECT id,assignment,'ready',? FROM pilot_cases WHERE id=? AND assignment=? AND
    (SELECT count(*) FROM pilot_members WHERE case_id=? AND submitted=1 AND consent=1 AND guardian=1)=2`,now,caseId,c.assignment,caseId).run()
  }
  return reply({ok:true})
 }
 if(route==='/consent'){
  if(staff||c.active||c.closed||(body.assignment!==undefined&&c.assignment!==body.assignment))return fail('locked',409)
  if(typeof body.consent!=='boolean'||typeof body.guardian!=='boolean')return fail('input',400)
  const changed=await stmt('UPDATE pilot_members SET consent=?,guardian=? WHERE id=? AND EXISTS(SELECT 1 FROM pilot_cases WHERE id=? AND assignment=? AND active=0 AND closed=0) RETURNING id',+body.consent,+body.guardian,member.id,caseId,c.assignment).first()
  if(changed&&(member.consent!==+body.consent||member.guardian!==+body.guardian)){
   await stmt(`INSERT INTO pilot_events(case_id,assignment,kind,created)
    SELECT id,assignment,CASE WHEN (SELECT count(*) FROM pilot_members WHERE case_id=? AND submitted=1 AND consent=1 AND guardian=1)=2 THEN 'ready' ELSE 'consent' END,? FROM pilot_cases WHERE id=? AND assignment=?`,caseId,now,caseId,c.assignment).run()
  }
  return changed?reply({ok:true}):fail('locked',409)
 }
 if(route==='/speech'){
  if(staff)return fail('permission',403)
  if(!ready||!c.active||c.closed||body.epoch!==c.active||typeof body.allow!=='boolean')return fail('session',409)
  const changed=await stmt('UPDATE pilot_members SET speech_epoch=? WHERE id=? AND EXISTS(SELECT 1 FROM pilot_cases WHERE id=? AND active=? AND closed=0) RETURNING id',body.allow?c.active:0,member.id,caseId,c.active).first()
  return changed?reply({ok:true}):fail('session',409)
 }
 if(route==='/withdraw'){
  if(staff||c.closed)return fail('permission',403)
  if(!c.active)return fail('session',409)
  await db.batch([stmt('UPDATE pilot_members SET consent=0 WHERE id=?',member.id),stmt('UPDATE pilot_cases SET active=0,reviewed=0 WHERE id=?',caseId),stmt('DELETE FROM pilot_signals WHERE case_id=?',caseId),stmt('DELETE FROM pilot_presence WHERE case_id=?',caseId),event(caseId,'withdrawn')])
  return reply({ok:true})
 }
 if(route==='/session'){
  if(!staff||c.closed)return fail('permission',403)
  if(!['start','topic','end'].includes(body.action))return fail('input',400)
  if(body.action==='start'&&!ready)return fail('consent',409)
  if(body.action==='topic'&&!c.active)return fail('session',409)
  const topic=clean(body.topic,300)
  if(body.action!=='end'&&!topic)return fail('input',400)
  if(body.action==='start'&&c.active)return fail('session',409)
  if(body.action==='start'){
   const changed=await stmt('UPDATE pilot_cases SET active=?,topic=?,reviewed=0 WHERE id=? AND assignment=? AND active=0 AND closed=0 AND (SELECT count(*) FROM pilot_members WHERE case_id=? AND submitted=1 AND consent=1 AND guardian=1)=2 RETURNING id',Date.now(),topic,caseId,c.assignment,caseId).first()
   if(!changed)return fail('consent',409)
  }else{
   if(!c.active || (body.epoch!==undefined&&c.active!==body.epoch))return fail('session',409)
   const changed=body.action==='end'
    ?await stmt('UPDATE pilot_cases SET active=0,reviewed=1 WHERE id=? AND assignment=? AND active=? RETURNING id',caseId,c.assignment,c.active).first()
    :await stmt('UPDATE pilot_cases SET topic=? WHERE id=? AND assignment=? AND active=? AND closed=0 RETURNING id',topic,caseId,c.assignment,c.active).first()
   if(!changed)return fail('session',409)
  }
  if(body.action!=='topic')await db.batch([
   stmt('DELETE FROM pilot_signals WHERE case_id=? AND epoch=?',caseId,c.active),
   stmt('DELETE FROM pilot_presence WHERE case_id=? AND EXISTS(SELECT 1 FROM pilot_cases WHERE id=? AND assignment=?)',caseId,caseId,c.assignment),
   stmt('INSERT INTO pilot_events(case_id,assignment,kind,created,actor) SELECT id,?,?,?,? FROM pilot_cases WHERE id=?',c.assignment,body.action==='start'?'started':'ended',now,email,caseId)
  ])
  return reply({ok:true})
 }
 if(route==='/chemistry'){
  if(!staff)return fail('permission',403)
  if(typeof body.publish!=='boolean')return fail('input',400)
  const summary=chemistrySummary(catalog,members.map(m=>({...m,answers:JSON.parse(m.answers)})))
  if(body.publish&&(!summary||summary.overall===null))return fail('incomplete',409)
  const changed=await stmt('UPDATE pilot_cases SET chemistry=?,chemistry_published=?,chemistry_time=? WHERE id=? AND assignment=? AND adviser_id IS ? RETURNING id',body.publish?JSON.stringify(summary):'',+body.publish,body.publish?now:0,caseId,c.assignment,assignee).first()
  if(!changed)return fail('permission',403)
  await event(caseId,body.publish?'chemistry_published':'chemistry_hidden',email).run()
  return reply({ok:true})
 }
 if(route==='/report'){
  if(!staff||c.active||!members.every(m=>m.submitted)||!clean(body.report,4000))return fail('locked',409)
  const changed=await stmt('UPDATE pilot_cases SET report=?,closed=1 WHERE id=? AND assignment=? AND active=0 AND closed=0 RETURNING id',clean(body.report,4000),caseId,c.assignment).first()
  if(changed)await stmt('INSERT INTO pilot_events(case_id,assignment,kind,created,actor) SELECT id,?,?,?,? FROM pilot_cases WHERE id=?',c.assignment,'report',now,email,caseId).run()
  return changed?reply({ok:true}):fail('locked',409)
 }
 if(route==='/survey'){
  if(staff||!c.closed||![body.rating,body.community].every(n=>Number.isInteger(n)&&n>=1&&n<=10))return fail('input',400)
  await stmt('UPDATE pilot_members SET rating=?,community=?,final_seen=1 WHERE id=?',body.rating,body.community,member.id).run()
  if(member.rating===null)await stmt(`INSERT INTO pilot_events(case_id,assignment,kind,created)
   SELECT id,assignment,CASE WHEN (SELECT count(rating) FROM pilot_members WHERE case_id=?)=2 THEN 'complete' ELSE 'feedback' END,? FROM pilot_cases WHERE id=?`,caseId,now,caseId).run()
  return reply({ok:true})
 }
 if(route==='/signals'){
  if(!c.active||!ready||Number(body.epoch||url.searchParams.get('epoch'))!==c.active)return fail('session',409)
  if(request.method==='GET'){
   await stmt('INSERT INTO pilot_presence(case_id,actor,seen) SELECT id,?,? FROM pilot_cases WHERE id=? AND active=? AND assignment=? ON CONFLICT(case_id,actor) DO UPDATE SET seen=excluded.seen',actor,now,caseId,c.active,c.assignment).run()
   const after=Number(url.searchParams.get('after')||0)
   if(!Number.isSafeInteger(after)||after<0)return fail('input',400)
   return reply({speechAllowed,signals:await all('SELECT id,sender,payload FROM pilot_signals WHERE case_id=? AND epoch=? AND recipient=? AND id>? ORDER BY id LIMIT 100',caseId,c.active,actor,after)})
  }
  const allowed=['adviser',...members.map(m=>m.id)]
  if(!allowed.includes(body.to)||body.to===actor||typeof body.payload!=='object'||!body.payload||JSON.stringify(body.payload).length>16000)return fail('input',400)
  const sent=await stmt('INSERT INTO pilot_signals(case_id,epoch,sender,recipient,payload,expires) SELECT id,active,?,?,?,? FROM pilot_cases WHERE id=? AND active=? AND assignment=? RETURNING id',actor,body.to,JSON.stringify(body.payload),now+900,caseId,c.active,c.assignment).first()
  return sent?reply({ok:true}):fail('session',409)
 }
 return fail('route',404)
}
