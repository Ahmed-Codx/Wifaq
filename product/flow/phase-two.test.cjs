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
  for(const file of ['0000_feedback.sql','0001_counts.sql','0002_surveys.sql']){
    db.exec(readFileSync(resolve(__dirname,'drizzle',file),'utf8'))
  }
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
  const totals=async(page,registered,completed)=>{
    const response=await page.request.get(endpoint)
    assert.equal(response.status(),200)
    assert.deepEqual(await response.json(),{registered,completed})
    await page.waitForFunction(expected=>{
      const values=Array.from(document.querySelectorAll('.impact .totals strong'),e=>e.textContent.trim())
      return values.length===2&&values.every((value,i)=>value===String(expected[i]))
    },[registered,completed])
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
  const submit=(p,form)=>p.locator('[data-form="'+form+'"] button[type=submit]').click()
  const privateEdit=async(p,value)=>{
   await act(p,'sample')
   await p.locator('main details:has([data-act="edit:q37"]) > summary').last().click()
   await act(p,'edit:q37');await act(p,'custom');await p.fill('[name=custom]',value);await submit(p,'customSave');await act(p,'confirm')
  }
  try{
   for(const [lang,gender,width,route] of [['en','A',1280,'engagement'],['ar','B',375,'engagement'],['en','B',390,'matching'],['ar','A',1370,'matching']]){
    const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'})
    const p=await freshPage(context)
    await p.goto(origin+'/#'+lang)
    await act(p,'processMap')
    assert.equal(await p.locator('.mapLane').count(),3)
    await act(p,'close')
    await p.click('.bar [data-act="slide:3"]')
    await act(p,'choose:'+route)
    await p.fill('[name=displayName]','Owner Example')
    await p.check('[name=gender][value='+gender+']')
    await submit(p,'customSignin')
    if(route==='engagement'){
     await p.fill('[name=first]','Partner Example');await submit(p,'register')
    }
    await privateEdit(p,'PRIVATE OWNER ANSWER')
    if(route==='engagement'){
     await p.locator('[data-screen=partner-intake]').waitFor()
     await act(p,'partnerBegin')
     assert(!(await p.locator('main').innerText()).includes('PRIVATE OWNER ANSWER'))
     await privateEdit(p,'PRIVATE PARTNER ANSWER')
    }else{
     await p.locator('[data-act^="select:"]').first().click()
     for(const action of ['send','reply','accept','after-skip','proceed','proceed','met','advisor','record'])await act(p,action)
    }
    await p.locator('[data-screen=engagement]').waitFor()
    const expected=await p.evaluate(()=>{
     const state=JSON.parse(sessionStorage.getItem('wifaq-journey-2.1'))
     const c=state.db.cases[state.db.users[state.id].caseId]
     return {a:JSON.stringify(state.db.users[c.a].answers),b:JSON.stringify(state.db.users[c.b].answers),source:c.engagement.source}
    })
    assert.equal(expected.source,route==='matching'?'matching':'direct')
    assert(!(await p.locator('main').innerText()).includes('PRIVATE OWNER ANSWER'))
    assert(!(await p.locator('main').innerText()).includes('PRIVATE PARTNER ANSWER'))
    const approvals=['self','partner','parentA','parentB']
    for(const key of approvals)await p.check('[data-form=eng-consent] [name='+key+']')
    for(const key of approvals){
     await p.uncheck('[data-form=eng-consent] [name='+key+']')
     assert.equal(await p.locator('[data-form=eng-consent]').evaluate(f=>f.checkValidity()),false)
     await submit(p,'eng-consent')
     assert.equal(await p.locator('[data-act=eng-join]').count(),0)
     await p.check('[data-form=eng-consent] [name='+key+']')
    }
    await submit(p,'eng-consent')
    await act(p,'eng-adviser')
    assert.equal(await p.locator('html').getAttribute('data-theme'),'premium')
    assert((await p.locator('main').textContent()).includes('PRIVATE OWNER ANSWER'))
    if(route==='engagement')assert((await p.locator('main').textContent()).includes('PRIVATE PARTNER ANSWER'))
    assert.equal(await p.inputValue('[data-form=eng-count] [name=count]'),'6')
    for(let n=1;n<=2;n++){
     if(n===2)await act(p,'eng-add')
     await p.fill('[data-form=eng-plan] [name=slot]','2030-01-01T18:00')
     await submit(p,'eng-plan')
     await act(p,'eng-participant');await act(p,'eng-join')
     await p.locator('.engFocus').waitFor()
     assert.equal(await p.locator('.engGuests>div').count(),3)
     const firstTopic=await p.locator('.engFocus h2').innerText()
     if(await p.locator('[data-act=eng-topic]').count()){
      await act(p,'eng-topic');assert.notEqual(await p.locator('.engFocus h2').innerText(),firstTopic)
     }
     await act(p,'eng-pause')
     const time=await p.locator('#engTimer').textContent()
     await p.reload();assert.equal(await p.locator('#engTimer').textContent(),time)
     assert(!(await p.locator('main').innerText()).includes('PRIVATE OWNER ANSWER'))
     if(n===2)await p.screenshot({path:'/private/tmp/wifaq-eng-call-'+lang+'-'+route+'.png'})
     await act(p,'eng-end');await act(p,'eng-endConfirm');await act(p,'eng-adviser')
     await p.locator('main details:has([data-form=eng-recap]) > summary').first().click()
     const recap=p.locator('[data-form=eng-recap]').nth(n-1)
     await recap.locator('textarea').fill('SHARED SESSION RECAP '+n)
     await recap.locator('button[type=submit]').click()
    }
    // Private adviser notes must remain outside the participant view and download.
    await p.locator('details:has(textarea[name="note-joint"]) > summary').last().click()
    await p.fill('textarea[name="note-joint"]','PRIVATE ADVISER NOTE')
    await submit(p,'adv-summary')
    await p.selectOption('[data-form=eng-report] [name=opinion]','discuss')
    await p.fill('[data-form=eng-report] [name=reasons]','Shared next step: agree how to divide household responsibilities. This is a short demo run; further review is needed.')
    await submit(p,'eng-report')
    await act(p,'eng-participant')
    await p.locator('.engReport').waitFor()
    await p.screenshot({path:'/private/tmp/wifaq-eng-report-'+lang+'-'+route+'.png'})
    const [copy]=await Promise.all([p.waitForEvent('download'),act(p,'eng-download')])
    const printed=readFileSync(await copy.path(),'utf8')
    assert(!printed.includes('PRIVATE'))
    assert(printed.includes('SHARED SESSION RECAP 2'))
    assert(!(await p.locator('main').innerText()).includes('PRIVATE ADVISER NOTE'))
    await act(p,'eng-finish')
    await p.locator('[data-form=survey]').waitFor()
    await p.check('[name=enjoyment][value="8"]');await p.check('[name=community][value="6"]')
    const [rated]=await Promise.all([p.waitForResponse(r=>r.url().endsWith('/api/survey')&&r.request().method()==='POST'),submit(p,'survey')])
    assert.equal(rated.status(),200)
    const after=await p.evaluate(()=>{
     const state=JSON.parse(sessionStorage.getItem('wifaq-journey-2.1'))
     const c=state.db.cases[state.db.users[state.id].caseId]
     return {a:JSON.stringify(state.db.users[c.a].answers),b:JSON.stringify(state.db.users[c.b].answers),sessions:c.engagement.sessions.length}
    })
    assert.equal(after.a,expected.a);assert.equal(after.b,expected.b);assert.equal(after.sessions,2)
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    await p.close()
    console.log('Passed',lang,route,'separate submissions or reuse, approvals, two sessions, topics, private notes, report and survey')
   }
   assert.deepEqual(errors,[])
   for(const body of posts)assert(!body.includes('PRIVATE')&&!body.includes('Owner Example')&&!body.includes('Partner Example'))
  }finally{await browser.close();server.close();db.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
