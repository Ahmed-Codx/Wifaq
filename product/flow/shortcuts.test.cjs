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
  try{
   for(const [lang,gender,width] of [['en','A',1280],['ar','B',320]]){
    const p=await freshPage(await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'}))
    await p.goto(origin+'/#'+lang)
    await p.click('.bar [data-act="slide:3"]')
    await act(p,'choose:matching')
    await p.fill('[name=displayName]','My saved name')
    await p.check('[name=gender][value='+gender+']')
    await p.click('[data-form=customSignin] button[type=submit]')
    await act(p,'sample')
    await p.locator('main details:has([data-act="edit:q37"]) > summary').last().click()
    await act(p,'edit:q37');await act(p,'custom')
    await p.fill('[name=custom]','My private saved answer')
    await p.click('[data-form=customSave] button[type=submit]')
    await p.locator('[data-screen=review]').waitFor()
    assert(await p.locator('.logo').evaluate(e=>e.getBoundingClientRect().height<52))
    const stops={question:'question',priorities:'priorities',matches:'matches',consent:'session',call:'session',advisor:'advisor',engagement:'engagement',engagementAdviser:'engagement-advisor',engagementCall:'engagement',report:'engagement',survey:'finish'}
    for(const [key,screen] of Object.entries(stops)){
     await act(p,'demoMenu')
     assert.equal(await p.locator('#sheet [data-act^="demoJump:"]').count(),11)
     if(key==='advisor')await p.screenshot({path:'/private/tmp/wifaq-shortcut-menu-'+lang+'.png'})
     await act(p,'demoJump:'+key)
     await p.locator('[data-screen='+screen+']').waitFor()
     assert.equal(await p.locator('.demoStrip').count(),1)
     assert(!(await p.locator('.panel').innerText()).includes('My private saved answer'))
     assert(!(await p.locator('.panel').innerText()).includes('My saved name'))
     if(key==='call')assert(await p.locator('.call').isVisible())
     if(key==='report')assert(await p.locator('.engReport').isVisible())
     if(key==='survey'){
      assert.equal(await p.locator('[data-form=survey] button[type=submit]').count(),0)
      await p.locator('[name=enjoyment][value="10"]').check()
      await p.locator('[name=community][value="10"]').check()
     }
     if(['call','engagement','survey'].includes(key))await p.reload()
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
     if(key==='advisor')await p.screenshot({path:'/private/tmp/wifaq-shortcuts-'+lang+'.png'})
     await act(p,'demoMenu')
     await p.click('#sheet [data-act=demoExit]')
     await p.locator('[data-screen=review]').waitFor()
     assert((await p.locator('.bar').innerText()).includes('My saved name'))
     assert((await p.locator('.panel').textContent()).includes('My private saved answer'))
     assert.equal(await p.locator('.demoStrip').count(),0)
    }
    // The normal finish button after jumping still cannot count a presentation.
    await act(p,'demoMenu');await act(p,'demoJump:report');await act(p,'eng-finish')
    await p.locator('[data-screen=finish]').waitFor()
    const counts=await (await p.request.get(endpoint)).json()
    assert.deepEqual(counts,{registered:lang==='en'?1:2,completed:0})
    assert.deepEqual(await (await p.request.get(origin+'/api/survey')).json(),{responses:0,enjoyment:null,community:null,overall:null})
    await act(p,'demoExit')
    for(const raw of posts){const body=JSON.parse(raw);assert.equal(body.step,'register')}
    console.log('Passed eleven presentation jumps, reload, restoration and unchanged public metrics',lang,width)
    await p.close()
   }
   assert.deepEqual(errors,[])
  }finally{await browser.close();server.close();db.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
