// Test real scrolling, slide navigation and moving between LTR/RTL without a server.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const assert=require('node:assert/strict')
const url=pathToFileURL(resolve(__dirname,'../../output/Wifaq-Journey.html')).href
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  for(const [width,height,lang] of [[1300,820,'en'],[390,844,'ar'],[320,600,'en'],[740,1000,'ar']]){
   const page=await browser.newPage({viewport:{width,height},offline:true})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   page.setDefaultTimeout(4200)
   const goto=async i=>{
     await page.waitForFunction(j=>{
       const view=document.getElementById('slides'), scene=view.children[j]
       const selected=document.querySelector('.deckDots button[aria-current]')
       return selected?.dataset.act==='slide:'+j&&Math.abs(scene.offsetTop-view.scrollTop)<2&&+getComputedStyle(scene.querySelector('.entry')).opacity>.98
     },i)
     assert(await page.evaluate(()=>document.querySelector('#slides').scrollWidth<=innerWidth+1))
   }
   await page.goto(url+'#'+lang)
   await page.evaluate(()=>document.fonts.ready)
   await goto(0)
   const images=await page.locator('.scene .portico img').evaluateAll(async nodes=>{
    await Promise.all(nodes.map(n=>n.decode()))
    return new Set(nodes.map(n=>n.currentSrc)).size
   })
   assert.equal(images,4,'Each of the four slides has distinct artwork')
   assert.equal(await page.locator('[data-total=cases]').count(),0,'Offline mode has no private counts')
   if(width>720){
    await page.mouse.move(width/2,height/2)
    const geometry=await page.locator('#slides').evaluate(v=>({height:v.clientHeight,scene:v.children[0].offsetHeight}))
    await page.mouse.wheel(0,geometry.scene>geometry.height+1?geometry.scene:100)
   }else await page.click('[data-act=down]')
   await goto(1)
   await page.click('[data-act=lang]')
   await goto(1)
   await page.keyboard.press('PageDown')
   await goto(2)
   await page.click('[data-act=down]')
   await goto(3)
   await page.click('.logo')
   await goto(0)
   await page.click('.bar [data-act="slide:3"]')
   await goto(3)
   await page.click('[data-act="choose:matching"]')
   await page.locator('.sampleAccounts > summary').click()
   const account=width>720?'A':'B'
   const expectedTheme=account==='A'?'heritage':'contemporary'
   await page.click('form[data-form=signin] [data-act="account:'+account+'"]')
   await page.click('form[data-form=signin] button[type=submit]')
   assert.equal(await page.locator('html').getAttribute('data-theme'),expectedTheme)
   await page.locator('[data-act=sample]').waitFor()
   await page.click('.logo')
   await goto(0)
   await page.click('.bar [data-act=resume]')
   await page.locator('[data-act=sample]').waitFor()
   assert.equal(await page.locator('html').getAttribute('data-theme'),expectedTheme)
   await page.click('[data-act=menu]')
   await page.click('[data-act=signout]')
   await goto(3)
   await page.locator('[data-act="choose:engagement"]').waitFor()
   assert.equal(await page.locator('.bar [data-act=resume]').count(),0)
   assert.deepEqual(errors,[])
   console.log('Passed presentation, language switch and resume',width,height)
   await page.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
