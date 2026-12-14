// Run after python3 product/flow/build.py. Requires Playwright and Chrome.
// Each case runs in an isolated context, from disk, with the network disabled.
const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const {pathToFileURL} = require('node:url')
const {resolve} = require('node:path')
const {accessSync} = require('node:fs')
const path = resolve(__dirname,'../../output/Wifaq-Journey.html')
accessSync(path)
const url = pathToFileURL(path).href

async function check(browser, lang, route, mobile) {
  const ar = lang==='ar'
  const known = route==='known'
  const first = ar?'سهيل':'Suhail'
  const privateText = ar?'مثال شخصي خاص':'Private fictional note'
  const context = await browser.newContext({
    viewport:mobile?{width:375,height:812}:{width:1440,height:900},
    isMobile:mobile, hasTouch:mobile, offline:true, reducedMotion:'reduce'
  })
  const page = await context.newPage()
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('console', m=>{ if(m.type()==='error') errors.push(m.text()) })
  page.on('pageerror', e=>errors.push(e.message))
  page.on('request', r=>{ if(/^https?:/.test(r.url())) errors.push('Network request '+r.url()) })
  const visible = selector=>page.locator(selector+':visible').first()
  const button = key=>visible('[data-act="'+key+'"]')
  const act = key=>button(key).click()
  const form = key=>visible('form[data-form="'+key+'"]')
  const submit = key=>form(key).locator('button[type="submit"]:visible').first().click()
  const main = page.locator('#main')
  const content = ()=>main.textContent()
  const noLeak = async()=>assert(!(await content()).includes(privateText),'Private text leaked from the adviser view')
  const noOverflow = async screen=>{
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)
    assert(overflow<=1,screen+' has '+overflow+' pixels of horizontal overflow')
  }
  const openAdviser = async()=>{
    // The tracker and the assigned case list can both lead to this same case.
    if(await button('advisor').isVisible())await act('advisor')
    if(!await form('adv-summary').isVisible() && await button('advisor').isVisible())await act('advisor')
  }
  try{
    await page.goto(url+'#'+lang)
    await button('route:'+route).waitFor()
    assert.equal(await page.locator('html').getAttribute('dir'),ar?'rtl':'ltr')
    await noOverflow('Entry')
    await act('route:'+route)
    const input = form('register').locator('[name=first]')
    if(known)await input.fill(first)
    else assert.equal(await input.count(),0)
    await submit('register')
    await act('sample')
    await button('confirm').waitFor()
    await noOverflow('Review')
    assert.equal(await main.locator('[data-act^="edit:q"]').count(),51)
    assert.equal(await main.locator('[data-act="edit:q2"]').count(),0)
    await main.locator('details:has([data-act="edit:q37"]) > summary').last().click()
    await act('edit:q37')
    await act('custom')
    await form('customSave').locator('textarea').fill(privateText)
    await submit('customSave')
    await button('confirm').waitFor()
    assert((await content()).includes(privateText))
    await act('confirm')
    await visible('[data-act^="select:"]').waitFor()
    await noOverflow('Introductions')
    if(known)assert((await content()).includes(first),'Named introduction missing')
    else {
      assert.equal(await main.locator('.match').count(),5)
      await visible('[data-act^="save:"]').click()
      await act('saves')
      assert.equal(await main.locator('.match').count(),1)
      await act('saves')
    }
    await noLeak()
    await visible('[data-act^="select:"]').click()
    await act('send')
    await act('reply')
    await noLeak()
    await act('accept')
    for(const round of [1,2]){
      for(let call=0;call<(round===1?2:1);call++){
        await act('join')
        await visible('#timer').waitFor()
        await noLeak()
        await noOverflow('Call '+round)
        await act('end')
      }
      await openAdviser()
      await form('adv-summary').waitFor()
      assert((await content()).includes(privateText),'Submitted answer missing from the adviser view')
      await submit('adv-summary')
      await main.locator('[role=status] article.plan').first().waitFor()
      await noOverflow('Adviser')
      await form('adv-recommend').locator('select[name=value]').selectOption('1')
      await submit('adv-recommend')
      await button('proceed').waitFor()
      await noLeak()
      await act('proceed')
      await act('proceed')
    }
    await button('met').waitFor()
    const revealedName = await main.locator('h2 bdi:visible').last().innerText()
    if(known)assert.equal(revealedName,first)
    assert(revealedName.trim())
    await act('met')
    await openAdviser()
    await act('record')
    await form('after-consent').waitFor()
    assert((await content()).includes(revealedName),'Handoff changed the partner')
    await noLeak()
    await form('after-consent').locator('[name=consent]').check()
    await submit('after-consent')
    await form('after-propose').locator('[name=slot]').selectOption({index:1})
    await submit('after-propose')
    await act('after-join')
    await visible('.guests').waitFor()
    assert((await main.locator('.guests').innerText()).includes(revealedName))
    await noOverflow('Guided conversation')
    await act('after-leave')
    await act('after-call:end')
    await form('after-learn').locator('[name=questionnaire]').check()
    await submit('after-learn')
    await act('after-report')
    await visible('.report .opinion').waitFor()
    await noLeak()
    await noOverflow('Report')
    await act('after-allowReport:loan')
    await button('after-downloadReport:loan').waitFor()
    assert.equal(await button('after-downloadReport:grant').isVisible(),false)
    const [copy]=await Promise.all([page.waitForEvent('download'),act('after-downloadReport:loan')])
    const printable=require('node:fs').readFileSync(await copy.path(),'utf8')
    assert(printable.includes(revealedName))
    assert(!printable.includes(privateText))
    assert(!printable.includes('<script'))
    await act('after-revokeReport:loan')
    assert.equal(await button('after-downloadReport:loan').isVisible(),false)
    await act('after-close')
    await act('after-finish')
    await button('after-finish').waitFor({state:'hidden'})
    assert.deepEqual(errors,[])
    console.log('Passed',lang,route,mobile?'mobile':'desktop')
  }catch(e){
    console.error(lang,route,errors,await main.innerText({timeout:1000}).catch(()=>''))
    throw e
  }finally{
    await context.close()
  }
}

async function main(){
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    for(const lang of ['en','ar']){
      for(const route of ['known','find'])await check(browser,lang,route,(lang==='ar')===(route==='known'))
    }
  }finally{
    await browser.close()
  }
}
main().catch(error=>{ console.error(error);process.exitCode=1 })
