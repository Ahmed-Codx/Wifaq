// Public, write-only feedback for the competition demo. No case or questionnaire API.
const html = '__WIFAQ_PREVIEW__'
const cached = {
  'Content-Type':'text/html; charset=utf-8','Cache-Control':'public, no-cache',
  'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
  'Permissions-Policy':'microphone=(), camera=(), geolocation=()'
}
const respond=status=>Response.json({ok:status===201},{
  status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...(status===429?{'Retry-After':'60'}:{})}
})

async function submitNote(request, db, url) {
  if (request.method!=='POST') return respond(405)
  if (request.headers.get('Origin')!==url.origin) return respond(403)
  if (request.headers.get('Content-Type')?.split(';')[0].trim()!=='application/json') return respond(415)
  if (!request.body || Number(request.headers.get('Content-Length'))>4096) return respond(413)
  let payload
  try {
    const reader=request.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true})
    let raw='', bytes=0
    while (true) {
      const {done,value}=await reader.read()
      if (done) break
      bytes+=value.byteLength
      if (bytes>4096) { await reader.cancel(); return respond(413) }
      raw+=decoder.decode(value,{stream:true})
    }
    payload=JSON.parse(raw+decoder.decode())
  } catch { return respond(400) }
  if (!payload || Object.keys(payload).sort().join(',')!=='lang,message,screen') return respond(400)
  const {lang,screen,message}=payload
  if (typeof message!=='string'||!message.trim()||message.length>600||message.includes('\u0000')||
      !['en','ar'].includes(lang)||typeof screen!=='string'||!/^[a-z0-9-]{1,60}$/.test(screen)) return respond(400)

  // Short-lived throttle buckets are kept in a separate table. Do not attach an address to messages.
  const now=Math.floor(Date.now()/1000)
  const addr=request.headers.get('CF-Connecting-IP')||'shared'
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(Math.floor(now/60)+'|'+addr))
  const bucket=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')
  const stmt=(sql,...params)=>db.prepare(sql).bind(...params)
  const limit=await stmt('INSERT INTO feedback_limits(bucket,hits,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=hits+1 RETURNING hits',bucket,now+120).first()
  if (limit.hits>(addr==='shared'?60:12)) return respond(429)
  await db.batch([
    stmt('DELETE FROM feedback_limits WHERE expires<=?',now),
    stmt('INSERT INTO feedback(screen,lang,message) VALUES(?,?,?)',screen,lang,message.trim())
  ])
  return respond(201)
}
export default {
  async fetch(request,env){
    const url=new URL(request.url)
    if (url.pathname==='/api/feedback') {
      try {return await submitNote(request,env.DB,url)} catch {return respond(503)}
    }
    if(!['/','/index.html'].includes(url.pathname)) return respond(404)
    if(!['GET','HEAD'].includes(request.method)) return respond(405)
    return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(html),c=>c.charCodeAt(0)),{headers:cached})
  }
}
