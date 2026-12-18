// Demo identities retain their visual theme, independent adviser case and sign-out behavior.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  for(const lang of ['en','ar'])for(const id of ['A','B','advisor']){
   const p=await b.newPage({viewport:{width:lang==='en'?1280:375,height:844},offline:true,reducedMotion:'reduce'})
   const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(4000)
   await p.goto(pathToFileURL(resolve(__dirname,'../../output/Wifaq-Journey.html')).href+'#'+lang)
   await p.click('.bar [data-act="slide:3"]');await p.click('[data-act="choose:matching"]')
   await p.click('.sampleAccounts > summary');await p.click('[data-act="account:'+id+'"]');await p.click('[data-form=signin] button[type=submit]')
   assert.equal(await p.locator('html').getAttribute('data-theme'),id==='A'?'heritage':id==='B'?'contemporary':'premium')
   await p.reload()
   if(id==='advisor'){
    const sampleScore=await p.locator('.caseRow .sampleAlignment bdi').innerText()
    assert.match(sampleScore,/^\d+\.\d%$/)
    await p.click('[data-act=advisor]')
    await p.locator('[data-screen=advisor]').waitFor()
    assert.equal(await p.locator('[data-screen=advisor] .highlight .split bdi').innerText(),sampleScore)
    await p.click('[data-act=demoMenu]');await p.click('[data-act="demoJump:engagementAdviser"]')
    await p.locator('[data-screen=engagement-advisor]').waitFor()
    assert.equal(await p.locator('html').getAttribute('data-theme'),'premium')
    await p.click('.demoStrip [data-act=demoExit]')
    await p.locator('[data-screen=advisor]').waitFor()
   }else{await p.click('[data-act=begin]');await p.locator('.questionCard').waitFor()}
   await p.click('[data-act=menu]');await p.click('#sheet [data-act=signout]')
   await p.locator('[data-act="choose:matching"]').waitFor()
   assert.equal(await p.locator('.bar [data-act=demoMenu]').count(),0)
   assert.deepEqual(errors,[])
   await p.close();console.log('Passed role sign-in, reload, adviser workspace and sign-out',lang,id)
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
