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
        if(request.url()!==endpoint)errors.push('Unexpected POST '+request.url())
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
    const context=await browser.newContext({reducedMotion:'reduce'})
    const page=await freshPage(context)
    await totals(page,0,0)
    const id=await register(page)
    await act(page,'home')
    await totals(page,1,0)
    await page.reload()
    await totals(page,1,0)
    await page.click('.bar [data-act=resume]')
    await act(page,'route:known')
    await page.fill('form[data-form=register] [name=first]','Fictional')
    await page.click('form[data-form=register] button[type=submit]')
    await act(page,'sample')
    await act(page,'confirm')
    await page.locator('[data-act^="select:"]:visible').first().click()
    for(const action of ['send','reply','accept','after-skip','proceed','proceed','met','advisor','record']){
      await act(page,action)
    }
    // Engagement alone does not count as finishing the demo.
    assert.deepEqual(await (await page.request.get(endpoint)).json(),{registered:1,completed:0})
    assert.equal(await submitStep(page,'complete',()=>act(page,'after-finish')),id)
    await act(page,'home')
    await totals(page,1,1)
    await page.reload()
    await totals(page,1,1)

    // A different sample account in the same browser cannot add another sign-up.
    const retry=await freshPage(context)
    await register(retry,true)
    await act(retry,'route:find')
    await retry.waitForSelector('[data-act=sample]')
    await act(retry,'home')
    await totals(retry,1,1)
    for(const step of ['register','complete']){
      const repeated=await retry.request.post(endpoint,{headers:{Origin:origin},data:{id,step}})
      assert.equal(repeated.status(),200)
      assert.deepEqual(await repeated.json(),{registered:1,completed:1})
    }

    // A different browser profile is a new registration, with no previous progress.
    const other=await freshPage(await browser.newContext({reducedMotion:'reduce'}))
    await totals(other,1,1)
    const otherId=await register(other)
    assert.notEqual(otherId,id)
    await act(other,'home')
    await totals(other,2,1)
    for(const raw of posts){
      const body=JSON.parse(raw)
      assert.deepEqual(body,{id:body.id,step:body.step})
      assert(body.id===id||body.id===otherId)
      assert(['register','complete'].includes(body.step))
    }
    assert.deepEqual(errors,[])
    console.log('Passed live counts, private payloads, resume, retries and isolated browser registration')
  }finally{
    await browser.close()
    server.close()
    db.close()
  }
}
run().catch(error=>{console.error(error);process.exitCode=1})
