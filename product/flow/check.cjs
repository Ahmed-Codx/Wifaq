// Offline checks of the two entry routes, the process map and all priority explanations.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  for(const [lang,width] of [['en',1440],['ar',320]]){
   const p=await browser.newPage({viewport:{width,height:900},offline:true,reducedMotion:'reduce'})
   const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(4000)
   const act=key=>p.locator('[data-act="'+key+'"]:visible').first().click()
   await p.goto(pathToFileURL(resolve(__dirname,'../../output/Wifaq-Journey.html')).href+'#'+lang)
   await p.click('.bar [data-act="slide:3"]')
   assert.equal(await p.locator('form[data-form=customSignin]').count(),0)
   await act('choose:matching');await p.fill('[name=displayName]','Example');await p.click('[data-form=customSignin] button[type=submit]')
   await act('sample');await act('priorities')
   const snapshot=await p.locator('.priorityList [aria-pressed=true]').evaluateAll(ns=>ns.map(n=>n.dataset.act))
   for(const topic of ['home','work','kids','faith','money','fam','life','pers','int']){
    await act('helpPriority:'+topic)
    assert((await p.locator('#sheet p').innerText()).length>20)
    await act('close')
   }
   assert.deepEqual(await p.locator('.priorityList [aria-pressed=true]').evaluateAll(ns=>ns.map(n=>n.dataset.act)),snapshot)
   await act('menu');await p.click('#sheet [data-act=processMap]')
   assert.equal(await p.locator('.mapLane').count(),3)
   await act('close')
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   await p.goto(pathToFileURL(resolve(__dirname,'../../output/Wifaq-Process-Map.html')).href)
   assert.equal(await p.locator('.mapLane').count(),3)
   await p.click('#lang')
   assert.equal(await p.locator('html').getAttribute('dir'),'rtl')
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   await p.screenshot({path:'/private/tmp/wifaq-map-'+lang+'.png'})
   assert.deepEqual(errors,[])
   await p.close();console.log('Passed two entry choices, priority explanations and bilingual process map',lang,width)
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
