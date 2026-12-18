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
  const register=async(page,repeat=false)=>{
    await page.click('.bar [data-act="slide:3"]')
    await page.locator('.sampleAccounts > summary').click()
    await act(page,repeat?'account:A':'account:B')
    const click=()=>page.click('form[data-form=signin] button[type=submit]')
    // The browser can skip a write it knows the server already acknowledged.
    const id=await (repeat?click():submitStep(page,'register',click))
    await page.waitForSelector('[data-act="route:known"]')
    assert.equal(await page.locator('html').getAttribute('data-theme'),repeat?'heritage':'contemporary')
    return id
  }
  try{
   for(const [lang,gender,displayName,width] of [['en','A','Ali <b>',1280],['ar','B','أمل',390]]){
    const count=lang==='en'?1:2
    const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'})
    const page=await freshPage(context)
    await page.goto(origin+'/#'+lang)
    await page.click('.bar [data-act="slide:3"]')
    const form=page.locator('[data-form=customSignin]')
    assert.equal(await form.locator('input:not([type=radio])').count(),1)
    assert.equal(await form.locator('[type=email],[type=password],[type=tel]').count(),0)
    await form.locator('input[name=displayName]').fill(displayName)
    await form.locator('input[name=gender][value='+gender+']').check()
    assert.equal(await page.locator('html').getAttribute('data-theme'),gender==='A'?'heritage':'contemporary')
    await Promise.all([page.waitForResponse(r=>r.url()===endpoint&&r.request().method()==='POST'),form.locator('button[type=submit]').click()])
    assert((await page.locator('.bar').innerText()).includes(displayName))
    assert.equal(await page.locator('.bar .userMenu b').count(),0)
    await page.reload()
    assert((await page.locator('.bar').innerText()).includes(displayName))
    await act(page,'route:known')
    await page.fill('input[name=first]','Fictional partner')
    await page.click('form[data-form=register] button[type=submit]')
    for(const action of ['sample','confirm'])await act(page,action)
    await page.locator('[data-act^="select:"]:visible').first().click()
    for(const action of ['send','reply','accept','after-skip','proceed','proceed','met','advisor','record','after-finish'])await act(page,action)
    await page.waitForSelector('form[data-form=survey]')
    const survey=page.locator('form[data-form=survey]')
    await survey.locator('button[type=submit]').click()
    assert.equal(await survey.evaluate(f=>f.checkValidity()),false)
    await survey.locator('input[name=enjoyment][value="'+(count===1?8:10)+'"]').check()
    await survey.locator('input[name=community][value="'+(count===1?6:8)+'"]').check()
    if(count===1){
     await page.route('**/api/survey',route=>route.request().method()==='POST'?route.fulfill({status:503,contentType:'application/json',body:'{}'}):route.continue())
     await survey.locator('button[type=submit]').click()
     await page.locator('#surveyError:not(:empty)').waitFor()
     assert(await survey.locator('input[name=enjoyment][value="8"]').isChecked())
     await page.unroute('**/api/survey')
    }
    const [response]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/api/survey')&&r.request().method()==='POST'&&r.status()===200),survey.locator('button[type=submit]').click()])
    assert.deepEqual(Object.keys(response.request().postDataJSON()).sort(),['community','enjoyment','id'])
    const expected=count===1?{responses:1,enjoyment:8,community:6,overall:7}:{responses:2,enjoyment:9,community:7,overall:8}
    assert.deepEqual(await response.json(),expected)
    await page.waitForSelector('form[data-form=survey]',{state:'hidden'})
    await act(page,'home')
    await totals(page,count,count)
    await page.waitForFunction(n=>document.querySelector('.surveyHeadline strong').textContent.includes(n),count===1?'7':'8')
    await page.locator('.surveyImpact summary').click()
    await page.evaluate(()=>document.fonts.ready)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    await page.screenshot({path:'/private/tmp/wifaq-new-home-'+lang+'.png'})
    const body=response.request().postDataJSON()
    const retry=await page.request.post(origin+'/api/survey',{headers:{Origin:origin},data:body})
    assert.deepEqual(await retry.json(),expected)
    await page.reload()
    await totals(page,count,count)
    await page.click('.bar [data-act=resume]')
    assert.equal(await page.locator('[data-form=survey]').count(),0)
    await page.click('[data-act=menu]')
    await page.click('#sheet [data-act=signout]')
    assert(!await page.evaluate(()=>JSON.stringify(sessionStorage).includes('Ali <b>')))
    await page.screenshot({path:'/private/tmp/wifaq-new-signin-'+lang+'.png'})
    await page.close()
   }
   for(const raw of posts){
    const data=JSON.parse(raw)
    assert(!raw.includes('Ali')&&!raw.includes('أمل'))
    assert.deepEqual(Object.keys(data).sort(),data.step?['id','step']:['community','enjoyment','id'])
   }
   assert.deepEqual(errors,[])
   console.log('Passed custom names, gender themes, reload, counters, completion, survey validation, retry, privacy, averages and deduplication in Arabic and English')
  }finally{
   await browser.close();server.close();db.close()
  }
}
run().catch(error=>{console.error(error);process.exitCode=1})
