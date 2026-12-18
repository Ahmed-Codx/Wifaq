// Public demo plus isolated, server-authorized private trial.
import {pilot} from './pilot-worker.mjs'
const html = '__WIFAQ_PREVIEW__'
const processMapHtml = '__WIFAQ_PROCESS_MAP__'
const pilotHtml = '__WIFAQ_PILOT__'
const speechModule = '__PILOT_SPEECH__'
const captureModule = '__PILOT_CAPTURE__'
const cached = {
  'Content-Type':'text/html; charset=utf-8','Cache-Control':'public, no-cache',
  'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
  'Permissions-Policy':'microphone=(), camera=(), geolocation=()'
}
const respond=status=>Response.json({ok:status===201},{
  status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...(status===429?{'Retry-After':'60'}:{})}
})

async function readPost(request, url, maxBytes) {
  if (request.method!=='POST') return respond(405)
  if (request.headers.get('Origin')!==url.origin) return respond(403)
  if (request.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json') return respond(415)
  if (!request.body || Number(request.headers.get('Content-Length'))>maxBytes) return respond(413)
  let payload
  try {
    const reader=request.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true})
    let raw='', bytes=0
    while (true) {
      const {done,value}=await reader.read()
      if (done) break
      bytes+=value.byteLength
      if (bytes>maxBytes) { await reader.cancel(); return respond(413) }
      raw+=decoder.decode(value,{stream:true})
    }
    payload=JSON.parse(raw+decoder.decode())
  } catch { return respond(400) }
  if (!payload || typeof payload!=='object' || Array.isArray(payload)) return respond(400)
  return payload
}

async function digest(text) {
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
  return Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')
}

// Separate one-minute write budgets by endpoint. Never associate addresses with demo data.
async function consumeBudget(request,db,scope,perMinute) {
  const now=Math.floor(Date.now()/1000)
  const addr=request.headers.get('CF-Connecting-IP')||'shared'
  const bucket=await digest(scope+'|'+Math.floor(now/60)+'|'+addr)
  const limit=await db.prepare('INSERT INTO feedback_limits(bucket,hits,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits').bind(bucket,now+120).first()
  return limit.hits>(addr==='shared'?perMinute*5:perMinute) ? null : now
}

async function submitNote(request, db, url) {
  const payload=await readPost(request,url,4096)
  if (payload instanceof Response) return payload
  if (Object.keys(payload).sort().join(',')!=='lang,message,screen') return respond(400)
  const {lang,screen,message}=payload
  if (typeof message!=='string'||!message.trim()||message.length>600||message.includes('\u0000')||
      !['en','ar'].includes(lang)||typeof screen!=='string'||!/^[a-z0-9-]{1,60}$/.test(screen)) return respond(400)
  const now=await consumeBudget(request,db,'feedback',12)
  if (now===null) return respond(429)
  const stmt=(sql,...params)=>db.prepare(sql).bind(...params)
  await db.batch([
    stmt('DELETE FROM feedback_limits WHERE expires<=?',now),
    stmt('INSERT INTO feedback(screen,lang,message) VALUES(?,?,?)',screen,lang,message.trim())
  ])
  return respond(201)
}

async function counts(request,db,url) {
  // A same-origin browser GET can omit Origin. Never accept a cross-site request.
  const origin=request.headers.get('Origin'), site=request.headers.get('Sec-Fetch-Site')
  if ((origin!==null && origin!==url.origin) || (site && !['same-origin','none'].includes(site))) return respond(403)
  if (request.method!=='GET') {
    const payload=await readPost(request,url,256)
    if (payload instanceof Response) return payload
    const {id,step}=payload
    if (Object.keys(payload).length!==2 || typeof id!=='string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) ||
        !['register','complete'].includes(step)) return respond(400)
    const now=await consumeBudget(request,db,'counts',60)
    if (now===null) return respond(429)
    const hash=await digest('wifaq-demo|'+id.toLowerCase())
    // A missing registration makes complete a no-op. Both writes are safe to retry.
    const write=step==='register'
      ? 'INSERT INTO demo_registrations(id_hash) VALUES(?) ON CONFLICT(id_hash) DO NOTHING'
      : 'INSERT INTO demo_completions(id_hash) SELECT id_hash FROM demo_registrations WHERE id_hash=? ON CONFLICT(id_hash) DO NOTHING'
    await db.batch([
      db.prepare('DELETE FROM feedback_limits WHERE expires<=?').bind(now),
      db.prepare(write).bind(hash)
    ])
  }
  // One row per claimed invitation. Earlier surveys also prove the person
  // reached the last screen, even if the visit predates final_seen.
  const {registered,completed,cases,joined,reached,responses,enjoyment,community,overall}=await db.prepare(`
    WITH current_cases AS (SELECT id,closed FROM pilot_cases WHERE expires > ?),
    participants AS (
      SELECT m.final_seen,c.closed,m.rating,m.community,
        (c.closed=1 AND m.rating BETWEEN 1 AND 10 AND m.community BETWEEN 1 AND 10) AS rated
      FROM current_cases c JOIN pilot_members m ON m.case_id=c.id
      WHERE m.login_hash IS NOT NULL
    )
    SELECT
      (SELECT count(*) FROM demo_registrations) AS registered,
      (SELECT count(*) FROM demo_completions) AS completed,
      (SELECT count(*) FROM current_cases) AS cases,
      count(*) AS joined,
      count(*) FILTER (WHERE closed=1 AND (final_seen=1 OR rated)) AS reached,
      count(*) FILTER (WHERE rated) AS responses,
      round(avg(rating) FILTER (WHERE rated),1) AS enjoyment,
      round(avg(community) FILTER (WHERE rated),1) AS community,
      round(avg((rating+community)/2.0) FILTER (WHERE rated),1) AS overall
    FROM participants`).bind(Math.floor(Date.now()/1000)).first()
  // Each case has just two slots. Never return an average for a single couple.
  const invited={registered:joined,completed:reached,responses,...(responses>=3
    ?{enjoyment,community,overall}:{enjoyment:null,community:null,overall:null})}
  return Response.json({registered,completed,cases,invited},{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
}

async function survey(request,db,url){
 const origin=request.headers.get('Origin'), site=request.headers.get('Sec-Fetch-Site')
 if((origin!==null&&origin!==url.origin)||(site&&!['same-origin','none'].includes(site)))return respond(403)
 if(request.method!=='GET'){
  const payload=await readPost(request,url,256)
  if(payload instanceof Response)return payload
  const {id,enjoyment,community}=payload
  if(Object.keys(payload).sort().join(',')!=='community,enjoyment,id'||typeof id!=='string'||
   !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)||
   ![enjoyment,community].every(n=>Number.isInteger(n)&&n>=1&&n<=10))return respond(400)
  const now=await consumeBudget(request,db,'survey',12)
  if(now===null)return respond(429)
  const hash=await digest('wifaq-demo|'+id.toLowerCase())
  const completed=await db.prepare('SELECT id_hash FROM demo_completions WHERE id_hash=?').bind(hash).first()
  if(!completed)return respond(409)
  await db.batch([
   db.prepare('DELETE FROM feedback_limits WHERE expires<=?').bind(now),
   db.prepare('INSERT INTO demo_surveys(id_hash,enjoyment,community) VALUES(?,?,?) ON CONFLICT(id_hash) DO UPDATE SET enjoyment=excluded.enjoyment,community=excluded.community').bind(hash,enjoyment,community)
  ])
 }
 const data=await db.prepare('SELECT count(*) AS responses, ROUND(AVG(enjoyment),1) AS enjoyment, ROUND(AVG(community),1) AS community, ROUND(AVG((enjoyment+community)/2.0),1) AS overall FROM demo_surveys').first()
 return Response.json(data,{headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
}

export default {
  async fetch(request,env){
    const url=new URL(request.url)
    if(url.pathname.startsWith('/api/pilot/')) {
      try{return await pilot(request,env)}catch{return respond(503)}
    }
    if(['/pilot-speech.js','/pilot-capture.js'].includes(url.pathname)){
      if(!['GET','HEAD'].includes(request.method))return respond(405)
      const speech=url.pathname==='/pilot-speech.js'
      return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(speech?speechModule:captureModule),c=>c.charCodeAt(0)),{
        headers:{'Content-Type':'text/javascript; charset=utf-8','X-Content-Type-Options':'nosniff',
          'Cache-Control':'public, no-cache','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer',
          'Content-Security-Policy':speech?"default-src 'none'; script-src 'self' 'wasm-unsafe-eval' blob:; connect-src https://cdn.jsdelivr.net; worker-src 'none'":"default-src 'none'"}
      })
    }
    if(['/adviser','/join','/private'].includes(url.pathname)){
      if(!['GET','HEAD'].includes(request.method))return respond(405)
      return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(pilotHtml),c=>c.charCodeAt(0)),{headers:{...cached,'Cache-Control':'no-store','Permissions-Policy':'microphone=(self), camera=(), geolocation=()', 'Content-Security-Policy':"default-src 'none'; script-src 'self' 'unsafe-inline'; worker-src 'self'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'self'; media-src blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}})
    }
    if(url.pathname==='/api/survey'){
      try{return await survey(request,env.DB,url)}catch{return respond(503)}
    }
    if (url.pathname==='/api/counts') {
      try {return await counts(request,env.DB,url)} catch {return respond(503)}
    }
    if (url.pathname==='/api/feedback') {
      try {return await submitNote(request,env.DB,url)} catch {return respond(503)}
    }
    if(!['/','/index.html','/process-map'].includes(url.pathname)) return respond(404)
    if(!['GET','HEAD'].includes(request.method)) return respond(405)
    return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(url.pathname==='/process-map'?processMapHtml:html),c=>c.charCodeAt(0)),{headers:cached})
  }
}
