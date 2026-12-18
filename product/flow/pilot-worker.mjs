// Private pilot: independent server-authorized cases, no client role switching.
import catalog from './questions.json' with {type:'json'}
const safeHeaders={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}
const reply=(data,status=200,headers={})=>Response.json(data,{status,headers:{...safeHeaders,...headers}})
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('')
const secret=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('')
const clean=(s,n=40)=>typeof s==='string'?s.trim().replace(/[\u0000-\u001f\u007f]/g,'').slice(0,n):''
const cookie=(token,age=259200)=>`__Host-wifaq-pilot=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`
const identity=(r,e)=>{const id=r.headers.get('oai-authenticated-user-id'),email=r.headers.get('oai-authenticated-user-email');return id&&email&&e.WIFAQ_ADVISER_EMAIL&&email.toLowerCase()===e.WIFAQ_ADVISER_EMAIL.toLowerCase()?id:null}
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
 const budget=await hash('pilot|'+(sensitive?'auth':'app')+'|'+Math.floor(now/60)+'|'+(request.headers.get('CF-Connecting-IP')||'unknown'))
 const hits=await stmt('INSERT INTO feedback_limits(bucket,hits,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits',budget,now+120).first()
 if(hits.hits>(sensitive?20:300))return reply({error:'rate'},429,{'Retry-After':'60'})
 // Bounded retention: trials expire after 30 days; credentials/invitations after 7 days.
 await db.batch([stmt('DELETE FROM pilot_signals WHERE expires<?',now),stmt('DELETE FROM pilot_sessions WHERE expires<?',now),stmt('DELETE FROM feedback_limits WHERE expires<?',now),stmt('DELETE FROM pilot_presence WHERE case_id IN(SELECT id FROM pilot_cases WHERE expires<?)',now),stmt('DELETE FROM pilot_sessions WHERE member_id IN(SELECT m.id FROM pilot_members m JOIN pilot_cases c ON c.id=m.case_id WHERE c.expires<?)',now),stmt('DELETE FROM pilot_signals WHERE case_id IN(SELECT id FROM pilot_cases WHERE expires<?)',now),stmt('DELETE FROM pilot_members WHERE case_id IN(SELECT id FROM pilot_cases WHERE expires<?)',now),stmt('DELETE FROM pilot_cases WHERE expires<?',now)])
 const owner=identity(request,env)
 const rawToken=request.headers.get('Cookie')?.match(/(?:^|; )__Host-wifaq-pilot=([a-f0-9]{48})(?:;|$)/)?.[1]
 let member=rawToken?await stmt('SELECT m.* FROM pilot_members m JOIN pilot_sessions s ON s.member_id=m.id JOIN pilot_cases c ON c.id=m.case_id WHERE s.token_hash=? AND s.expires>? AND c.expires>?',await hash(rawToken),now,now).first():null
 const startSession=async m=>{const token=secret();await stmt('INSERT INTO pilot_sessions(token_hash,member_id,expires) VALUES(?,?,?)',await hash(token),m.id,now+259200).run();return cookie(token)}
 if(route==='/register'&&request.method==='POST'){
  if(typeof body.invite!=='string'||!/^[a-f0-9]{48}$/.test(body.invite)||!clean(body.name)||!['M','F'].includes(body.gender)||body.consent!==true)return fail('input',400)
  const m=await stmt('SELECT m.* FROM pilot_members m JOIN pilot_cases c ON c.id=m.case_id WHERE m.invite_hash=? AND m.name IS NULL AND c.created>? AND c.closed=0',await hash(body.invite),now-604800).first()
  if(!m)return fail('invite',409)
  const key=secret(),changed=await stmt('UPDATE pilot_members SET name=?,gender=?,login_hash=? WHERE id=? AND name IS NULL RETURNING id',clean(body.name),body.gender,await hash(key),m.id).first()
  if(!changed)return fail('invite',409)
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
 if(route==='/me'&&request.method==='GET')return reply({role:owner?'adviser':member?'participant':null,signedIn:!!request.headers.get('oai-authenticated-user-id'),...(member&&!owner?{member:{id:member.id,name:member.name,gender:member.gender,caseId:member.case_id}}:{})})
 if(!owner&&!member)return fail('signin',401)
 if(route==='/cases'&&request.method==='GET'){
  if(!owner)return fail('permission',403)
  const cases=await all('SELECT id,label,created,expires,active,closed FROM pilot_cases WHERE owner=? ORDER BY created DESC',owner)
  for(const c of cases)c.members=await all('SELECT id,name,gender,submitted FROM pilot_members WHERE case_id=? ORDER BY slot',c.id)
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
 const caseId=clean(body.caseId||url.searchParams.get('caseId'),60),c=await stmt('SELECT * FROM pilot_cases WHERE id=?',caseId).first()
 if(!c||(owner?c.owner!==owner:member.case_id!==caseId))return fail('permission',403)
 const actor=owner?'adviser':member.id
 const members=await all('SELECT * FROM pilot_members WHERE case_id=? ORDER BY slot',caseId)
 const ready=members.length===2&&members.every(m=>m.submitted&&m.consent&&m.guardian)
 const speechAllowed=Boolean(c.active && ready && members.every(m=>m.speech_epoch===c.active))
 if(route==='/case'&&request.method==='GET'){
  const roster=await all('SELECT actor,seen FROM pilot_presence WHERE case_id=? AND seen>?',caseId,now-20)
  const publicCase={id:c.id,label:c.label,active:c.active,topic:c.topic,report:c.report,closed:c.closed,expires:c.expires,ready,roster:roster.map(r=>r.actor),members:members.map(m=>({id:m.id,name:m.name,gender:m.gender,submitted:!!m.submitted,consent:!!m.consent,guardian:!!m.guardian,...(owner&&m.submitted?{answers:JSON.parse(m.answers)}:{})}))}
  publicCase.speechAllowed=speechAllowed
  return reply({case:publicCase,...(!owner?{self:{answers:JSON.parse(member.answers),submitted:!!member.submitted,consent:!!member.consent,guardian:!!member.guardian,speechConsent:Boolean(c.active&&member.speech_epoch===c.active),rating:member.rating,community:member.community}}:{})})
 }
 if(request.method!=='POST'&&route!=='/signals')return fail('method',405)
 if(route==='/answers'){
  if(owner||member.submitted||c.closed)return fail('locked',409)
  if(!validAnswers(body.answers))return fail('input',400)
  if(body.submit===true&&!catalog.filter(q=>visible(q,body.answers)).every(q=>body.answers[q.id]))return fail('incomplete',400)
  await stmt('UPDATE pilot_members SET answers=?,submitted=? WHERE id=? AND submitted=0',JSON.stringify(body.answers),body.submit===true?1:0,member.id).run()
  return reply({ok:true})
 }
 if(route==='/consent'){
  if(owner||c.active||c.closed)return fail('locked',409)
  if(typeof body.consent!=='boolean'||typeof body.guardian!=='boolean')return fail('input',400)
  const changed=await stmt('UPDATE pilot_members SET consent=?,guardian=? WHERE id=? AND EXISTS(SELECT 1 FROM pilot_cases WHERE id=? AND active=0 AND closed=0) RETURNING id',+body.consent,+body.guardian,member.id,caseId).first()
  return changed?reply({ok:true}):fail('locked',409)
 }
 if(route==='/speech'){
  if(owner)return fail('permission',403)
  if(!ready||!c.active||c.closed||body.epoch!==c.active||typeof body.allow!=='boolean')return fail('session',409)
  const changed=await stmt('UPDATE pilot_members SET speech_epoch=? WHERE id=? AND EXISTS(SELECT 1 FROM pilot_cases WHERE id=? AND active=? AND closed=0) RETURNING id',body.allow?c.active:0,member.id,caseId,c.active).first()
  return changed?reply({ok:true}):fail('session',409)
 }
 if(route==='/withdraw'){
  if(owner||c.closed)return fail('permission',403)
  await db.batch([stmt('UPDATE pilot_members SET consent=0 WHERE id=?',member.id),stmt('UPDATE pilot_cases SET active=0 WHERE id=?',caseId),stmt('DELETE FROM pilot_signals WHERE case_id=?',caseId),stmt('DELETE FROM pilot_presence WHERE case_id=?',caseId)])
  return reply({ok:true})
 }
 if(route==='/session'){
  if(!owner||c.closed)return fail('permission',403)
  if(!['start','topic','end'].includes(body.action))return fail('input',400)
  if(body.action==='start'&&!ready)return fail('consent',409)
  if(body.action==='topic'&&!c.active)return fail('session',409)
  const topic=clean(body.topic,300)
  if(body.action!=='end'&&!topic)return fail('input',400)
  if(body.action==='start'&&c.active)return fail('session',409)
  if(body.action==='start'){
   const changed=await stmt('UPDATE pilot_cases SET active=?,topic=? WHERE id=? AND active=0 AND closed=0 AND (SELECT count(*) FROM pilot_members WHERE case_id=? AND submitted=1 AND consent=1 AND guardian=1)=2 RETURNING id',Date.now(),topic,caseId,caseId).first()
   if(!changed)return fail('consent',409)
  }else{
   if(!c.active || (body.epoch!==undefined&&c.active!==body.epoch))return fail('session',409)
   const changed=body.action==='end'
    ?await stmt('UPDATE pilot_cases SET active=0 WHERE id=? AND active=? RETURNING id',caseId,c.active).first()
    :await stmt('UPDATE pilot_cases SET topic=? WHERE id=? AND active=? AND closed=0 RETURNING id',topic,caseId,c.active).first()
   if(!changed)return fail('session',409)
  }
  if(body.action!=='topic')await db.batch([stmt('DELETE FROM pilot_signals WHERE case_id=?',caseId),stmt('DELETE FROM pilot_presence WHERE case_id=?',caseId)])
  return reply({ok:true})
 }
 if(route==='/report'){
  if(!owner||c.active||!members.every(m=>m.submitted)||!clean(body.report,4000))return fail('locked',409)
  const changed=await stmt('UPDATE pilot_cases SET report=?,closed=1 WHERE id=? AND active=0 AND closed=0 RETURNING id',clean(body.report,4000),caseId).first();return changed?reply({ok:true}):fail('locked',409)
 }
 if(route==='/survey'){
  if(owner||!c.closed||![body.rating,body.community].every(n=>Number.isInteger(n)&&n>=1&&n<=10))return fail('input',400)
  await stmt('UPDATE pilot_members SET rating=?,community=? WHERE id=?',body.rating,body.community,member.id).run();return reply({ok:true})
 }
 if(route==='/delete'){
  if(!owner||c.active)return fail('permission',403)
  await db.batch([stmt('DELETE FROM pilot_sessions WHERE member_id IN(SELECT id FROM pilot_members WHERE case_id=?)',caseId),stmt('DELETE FROM pilot_presence WHERE case_id=?',caseId),stmt('DELETE FROM pilot_signals WHERE case_id=?',caseId),stmt('DELETE FROM pilot_members WHERE case_id=?',caseId),stmt('DELETE FROM pilot_cases WHERE id=?',caseId)])
  return reply({ok:true})
 }
 if(route==='/signals'){
  if(!c.active||!ready||Number(body.epoch||url.searchParams.get('epoch'))!==c.active)return fail('session',409)
  if(request.method==='GET'){
   await stmt('INSERT INTO pilot_presence(case_id,actor,seen) VALUES(?,?,?) ON CONFLICT(case_id,actor) DO UPDATE SET seen=excluded.seen',caseId,actor,now).run()
   const after=Number(url.searchParams.get('after')||0)
   if(!Number.isSafeInteger(after)||after<0)return fail('input',400)
   return reply({speechAllowed,signals:await all('SELECT id,sender,payload FROM pilot_signals WHERE case_id=? AND epoch=? AND recipient=? AND id>? ORDER BY id LIMIT 100',caseId,c.active,actor,after)})
  }
  const allowed=['adviser',...members.map(m=>m.id)]
  if(!allowed.includes(body.to)||body.to===actor||typeof body.payload!=='object'||!body.payload||JSON.stringify(body.payload).length>16000)return fail('input',400)
  await stmt('INSERT INTO pilot_signals(case_id,epoch,sender,recipient,payload,expires) VALUES(?,?,?,?,?,?)',caseId,c.active,actor,body.to,JSON.stringify(body.payload),now+900).run();return reply({ok:true})
 }
 return fail('route',404)
}
