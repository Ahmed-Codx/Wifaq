// Exercise each demo identity. Confirm that standalone adviser access starts in a new case.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const assert=require('node:assert/strict')
const url=pathToFileURL(resolve(__dirname,'../../output/Wifaq-Journey.html')).href
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  for(const [width,height,lang] of [[1280,800,'en'],[390,844,'ar'],[375,740,'en'],[1360,880,'ar']]){
   const p=await browser.newPage({viewport:{width,height},offline:true,reducedMotion:'reduce'})
   const errors=[]
   p.setDefaultTimeout(3800)
   p.on('pageerror',e=>errors.push(e.message))
   const act=key=>p.locator('[data-act="'+key+'"]').first().click()
   const submit=key=>p.locator('form[data-form="'+key+'"] button[type=submit]').click()
   const check=async (state,screen)=>{
    await p.locator('html[data-theme='+state+'] '+screen).first().waitFor()
    await p.evaluate(()=>document.fonts.ready)
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
    assert(!(await p.locator('main').innerText()).includes('Secret Example'))
    assert.equal(await p.locator('[type=password],[type=email]').count(),0)
   }
   const capture=async name=>{
    if(process.env.WIFAQ_SNAPSHOTS)await p.screenshot({path:resolve(process.env.WIFAQ_SNAPSHOTS,'access-'+width+'-'+name+'.png')})
   }
   await p.goto(url+'#'+lang)
   await act('slide:3')
   for(const [id,style] of [['B','contemporary'],['A','heritage'],['advisor','premium']]){
    await p.locator('.sampleAccounts > summary').click()
    await act('account:'+id)
    await check(style,'.signIn')
    await capture(id+'-signin')
    await submit('signin')
    await check(style,id==='advisor'?'[data-screen=cases]':'[data-screen=paths]')
    await capture(id+'-inside')
    await p.reload()
    await check(style,id==='advisor'?'[data-screen=cases]':'[data-screen=paths]')
    if(id==='advisor'){
     await act('advisor')
     await check(style,'[data-screen=advisor]')
     await capture('case')
     await submit('adv-summary')
     await p.locator('.stack[role=status]').waitFor()
     await p.selectOption('select[name=value]','1')
     await submit('adv-recommend')
     await check(style,'[data-screen=cases]')
     await act('advisor')
     assert.equal(await p.locator('[data-form="adv-recommend"],[data-act="tracker"],[data-act="proceed"]').count(),0)
     await act('home')
     await check(style,'#slides')
     await p.click('.bar [data-act=resume]')
     await check(style,'[data-screen=advisor]')
    }else{
     await act('route:known')
     await p.fill('input[name=first]','Secret Example')
     await submit('register')
     await act('begin')
     await check(style,'[data-screen=question]')
     await capture(id+'-question')
    }
    await act('menu')
    await p.click('#sheet [data-act=signout]')
    await check('contemporary','.customSignIn')
    assert(!await p.evaluate(()=>JSON.stringify(sessionStorage).includes('Secret Example')))
   }
   assert.deepEqual(errors,[])
   console.log('Passed role selection, standalone adviser case and sign-out',lang,width)
   await p.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
