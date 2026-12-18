import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import worker from './worker.mjs'

const db=new DatabaseSync(':memory:')
db.exec(readFileSync(new URL('./drizzle/0000_feedback.sql',import.meta.url),'utf8'))
db.exec(readFileSync(new URL('./drizzle/0001_counts.sql',import.meta.url),'utf8'))
db.exec(readFileSync(new URL('./drizzle/0002_surveys.sql',import.meta.url),'utf8'))
db.exec(readFileSync(new URL('./drizzle/0003_private_pilot.sql',import.meta.url),'utf8'))
db.exec(readFileSync(new URL('./drizzle/0007_final_step.sql',import.meta.url),'utf8'))
const env={DB:{
  prepare(sql){
    const stmt=db.prepare(sql)
    const bind=(...values)=>({first:()=>stmt.get(...values),run:()=>stmt.run(...values)})
    return {...bind(),bind}
  },
  batch:items=>items.map(s=>s.run())
}}
const row={screen:'intro',message:'Unit test only',lang:'en'}
const origin='https://example.test'
const post=(body,site=origin)=>worker.fetch(new Request(origin+'/api/feedback',{method:'POST',headers:{Origin:site,'Content-Type':'application/json'},body:JSON.stringify(body)}),env)
assert.equal((await post(row,'https://other.example')).status,403)
assert.equal((await post({...row,answers:{}})).status,400)
assert.equal((await post({...row,message:' '})).status,400)
assert.equal((await post({...row,message:'a'.repeat(601)})).status,400)
assert.equal((await post({...row,screen:'Name of a user'})).status,400)
assert.equal((await worker.fetch(new Request(origin+'/api/feedback'),env)).status,405)
assert.equal((await post(row)).status,201)
assert.equal(db.prepare('SELECT count(*) AS n FROM feedback').get().n,1)
db.exec('UPDATE feedback_limits SET hits=99')
assert.equal((await post(row)).status,429)
db.exec('DELETE FROM feedback_limits')
console.log('Verified validation, isolation, throttling and write-only storage')
if(process.argv.includes('--browser')){
 const {chromium}=createRequire(import.meta.url)('playwright')
 const html=readFileSync(new URL('../../output/Wifaq-Journey.html',import.meta.url))
 const server=createServer(async (req,res)=>{
   if(req.url==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end(html);return}
   if(!['/api/feedback','/api/counts','/api/survey'].includes(req.url)){res.writeHead(404);res.end();return}
   const init={method:req.method,headers:req.headers}
   if(req.method==='POST')Object.assign(init,{body:req,duplex:'half'})
   const received=await worker.fetch(new Request('http://'+req.headers.host+req.url,init),env)
   res.writeHead(received.status,Object.fromEntries(received.headers));res.end(await received.text())
 })
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const browser=await chromium.launch({channel:'chrome'})
 try {
  for(const lang of ['en','ar']){
   const p=await browser.newPage({viewport:{width:lang==='en'?1200:375,height:800}})
   p.setDefaultTimeout(3500)
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.goto('http://127.0.0.1:'+server.address().port+'/#'+lang)
   await p.click('#feedback-open')
   await p.fill('#feedback-text','Only for the start screen')
   await p.keyboard.press('Escape')
   await p.click('.bar [data-act="slide:3"]')
   await p.click('[data-act="choose:engagement"]')
   await p.click('.sampleAccounts > summary')
   await p.click('form[data-form=signin] [data-act="account:B"]')
   await p.click('form[data-form=signin] button[type=submit]')
   assert.equal(await p.locator('html').getAttribute('data-theme'),'contemporary')
   await p.fill('[name=first]','Private name')
   await p.click('#feedback-open')
   assert.equal(await p.inputValue('#feedback-text'),'')
   const message=lang==='en'?'Technical test only':'اختبار تقني فقط'
   await p.fill('#feedback-text',message)
   const [sent]=await Promise.all([p.waitForResponse(r=>r.url().endsWith('/api/feedback')),p.click('#feedback-send')])
   assert.equal(sent.status(),201)
   assert.deepEqual(sent.request().postDataJSON(),{screen:'register',message,lang})
   await p.click('#feedback-done')
   assert.equal(await p.inputValue('[name=first]'),'Private name')
   assert.equal(db.prepare('SELECT message FROM feedback ORDER BY id DESC LIMIT 1').get().message,message)
   assert.deepEqual(errors,[])
   console.log(lang,'feedback submitted to in-memory database, no name included')
   await p.close()
  }
 }finally{await browser.close();server.close()}
}
