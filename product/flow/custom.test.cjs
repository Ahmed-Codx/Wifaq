// Run after build.py with Node's SQLite module, Playwright and Chrome.
// All browser traffic stays on loopback. Both tables and browser profiles are temporary.
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {resolve}=require('node:path')
const {createServer}=require('node:http')
const {DatabaseSync}=require('node:sqlite')
const {chromium}=require('playwright')

async function run(){
  const {default:worker}=await import('./worker.mjs')
  const html=readFileSync(resolve(__dirname,'../../output/Wifaq-Journey.html'))
  const db=new DatabaseSync(':memory:')
  for(const file of ['0000_feedback.sql','0001_counts.sql','0002_surveys.sql','0003_private_pilot.sql','0007_final_step.sql']){
    db.exec(readFileSync(resolve(__dirname,'drizzle',file),'utf8'))
  }
  const addCase=db.prepare('INSERT INTO pilot_cases(id,owner,label,created,expires) VALUES(?,?,?,?,?)')
  const now=Math.floor(Date.now()/1000)
  for(let i=1;i<=3;i++)addCase.run('case-'+i,'owner','Private label '+i,now,now+3600)
  db.exec("UPDATE pilot_cases SET closed=1 WHERE id IN ('case-1','case-2')")
  const newMember=db.prepare('INSERT INTO pilot_members(id,case_id,slot,invite_hash,login_hash,name,final_seen,rating,community) VALUES (?,?,?,?,?,?,?,?,?)')
  for(let i=0;i<5;i++)newMember.run('member'+i,'case-'+(1+Math.floor(i/2)),i%2,'i'+i,'token'+i,'Private person',+(i<4),i<3?7+i:null,i<3?8+i:null)
  const invited={registered:5,completed:4,responses:3,enjoyment:8,community:9,overall:8.5}
  const env={DB:{
    prepare(sql){
      const stmt=db.prepare(sql)
      const bind=(...values)=>({first:()=>stmt.get(...values),run:()=>stmt.run(...values)})
      return {...bind(),bind}
    },
    batch:statements=>statements.map(stmt=>stmt.run())
  }}
  const errors=[]
  const server=createServer(async(req,res)=>{
    try{
      if(req.url==='/'){
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'})
        return res.end(html)
      }
      if(req.url==='/favicon.ico'){res.writeHead(204);return res.end()}
      assert(['/api/counts','/api/survey'].includes(req.url))
      assert(['GET','POST'].includes(req.method))
      const init={method:req.method,headers:req.headers}
      if(req.method==='POST')Object.assign(init,{body:req,duplex:'half'})
      const response=await worker.fetch(new Request('http://'+req.headers.host+req.url,init),env)
      res.writeHead(response.status,Object.fromEntries(response.headers))
      res.end(await response.text())
    }catch(error){
      errors.push(error.message)
      res.writeHead(500)
      res.end()
    }
  })
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const origin='http://127.0.0.1:'+server.address().port
  const endpoint=origin+'/api/counts'
  const browser=await chromium.launch({channel:'chrome',headless:true}).catch(error=>{
    server.close()
    db.close()
    throw error
  })
  const posts=[]
  const freshPage=async(context)=>{
    const page=await context.newPage()
    page.setDefaultTimeout(5000)
    page.on('pageerror',error=>errors.push(error.message))
    await page.route('**/*',route=>{
      const request=route.request()
      if(new URL(request.url()).origin!==origin){
        errors.push('Unexpected external request '+request.url())
        return route.abort()
      }
      if(request.method()==='POST'){
        if(![endpoint,origin+'/api/survey'].includes(request.url()))errors.push('Unexpected POST '+request.url())
        posts.push(request.postData())
      }
      return route.continue()
    })
    await page.goto(origin+'/#en')
    return page
  }
  const totals=async(page,registered,completed,cases=3)=>{
    const response=await page.request.get(endpoint)
    assert.equal(response.status(),200)
    assert.deepEqual(await response.json(),{registered,completed,cases,invited})
    await page.waitForFunction(expected=>{
      const values=Array.from(document.querySelectorAll('.impact .totals strong'),e=>e.textContent.trim())
      return values.length===3&&values.every((value,i)=>value===String(expected[i]))
    },[cases,invited.registered,invited.completed])
  }
  const act=(page,key)=>page.locator('[data-act="'+key+'"]:visible').first().click()
  const submitStep=async(page,step,click)=>{
    const [response]=await Promise.all([
      page.waitForResponse(r=>r.url()===endpoint&&r.request().method()==='POST'&&r.request().postDataJSON().step===step),
      click()
    ])
    assert.equal(response.status(),200)
    const body=response.request().postDataJSON()
    assert.deepEqual(body,{id:body.id,step})
    assert.match(body.id,/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i)
    return body.id
  }
  try{
   for(const [lang,gender,width] of [['en','A',1280],['ar','B',375]]){
    const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'})
    const p=await freshPage(context)
    await p.goto(origin+'/#'+lang)
    await p.reload()
    assert.equal(await p.locator('html').getAttribute('lang'),lang)
    await totals(p,lang==='en'?0:1,0)
    assert.doesNotMatch(await p.locator('.impact').innerText(),/Private label|Private person|NaN/)
    assert.match(await p.locator('.surveyHeadline strong').innerText(),/8[.]5/)
    assert.equal(await p.locator('[data-counts=invited]').getAttribute('aria-pressed'),'true')
    await p.locator('[data-counts=demo]').click()
    assert.deepEqual(await p.locator('.totals strong').allTextContents(),[lang==='en'?'0':'1','0'])
    assert.match(await p.locator('.surveyHeadline strong').innerText(),/—/)
    await p.locator('[data-counts=invited]').click()
    await p.locator('.surveyImpact summary').click()
    assert.deepEqual(await p.locator('.ratingRow bdi').allTextContents(),['8 / 10','9 / 10'])
    await p.locator('.surveyImpact summary').click()
    assert(await p.locator('.onlineTotals').evaluate(n=>n.scrollWidth<=n.clientWidth+1))
    await act(p,'slide:1')
    await p.waitForSelector('[aria-current="step"][data-act="slide:1"]')
    addCase.run('another','owner','Private label',now,now+3600)
    await act(p,'slide:0')
    await totals(p,lang==='en'?0:1,0,4)
    await p.locator('.surveyImpact summary').click()
    db.exec("DELETE FROM pilot_cases WHERE id='another'")
    await p.evaluate(()=>window.dispatchEvent(new Event('online')))
    await totals(p,lang==='en'?0:1,0)
    assert(await p.locator('.surveyImpact details').evaluate(d=>d.open))
    await p.locator('.surveyImpact summary').click()
    await p.click('.bar [data-act="slide:3"]');await act(p,'choose:matching')
    const form=p.locator('[data-form=customSignin]')
    assert.equal(await form.locator('input:not([type=radio])').count(),1)
    assert.equal(await form.locator('[type=email],[type=password],[type=tel]').count(),0)
    await p.fill('[name=displayName]','Local <b> Name');await p.check('[name=gender][value='+gender+']')
    await p.click('[data-form=customSignin] button[type=submit]')
    await p.locator('[data-screen=intro]').waitFor()
    await act(p,'home');await totals(p,lang==='en'?1:2,0)
    await p.reload();await p.click('.bar [data-act=resume]')
    assert((await p.locator('.bar').textContent()).includes('Local <b> Name'))
    assert.equal(await p.locator('.bar b').count(),0)
    await act(p,'demoMenu');await act(p,'demoJump:report');await act(p,'eng-finish')
    await p.locator('[data-screen=finish]').waitFor()
    assert.equal(await p.locator('[data-form=survey] button[type=submit]').count(),0)
    assert.deepEqual(await (await p.request.get(endpoint)).json(),{registered:lang==='en'?1:2,completed:0,cases:3,invited})
    await p.locator('.demoStrip [data-act=demoExit]').click()
    await p.locator('[data-screen=intro]').waitFor()
    await act(p,'menu');await p.click('#sheet [data-act=signout]')
    assert(!await p.evaluate(()=>JSON.stringify(sessionStorage).includes('Local <b> Name')))
    for(const raw of posts){const body=JSON.parse(raw);assert.deepEqual(Object.keys(body).sort(),['id','step']);assert.equal(body.step,'register')}
    assert.deepEqual(errors,[])
    await p.close();console.log('Passed custom sign-in, private payload, resume, no duplicate completion from demo and sign-out',lang)
   }
  }finally{await browser.close();server.close();db.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
