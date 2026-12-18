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
  // Both languages exercise one completed and one skipped conversation.
  const takeCall = known
  const identity = known?'A':'B'
  const ownName = known?(ar?'خالد':'Khalid'):(ar?'مريم':'Maryam')
  const participantTheme = known?'heritage':'contemporary'
  const first = ar?'ليلى':'Layla'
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
  const theme = async expected=>assert.equal(await page.locator('html').getAttribute('data-theme'),expected)
  const content = ()=>main.textContent()
  const noLeak = async()=>assert(!(await content()).includes(privateText),'Private text leaked from the adviser view')
  const noMoreSessions = async()=>{
    assert.equal(await main.locator('[data-form="after-consent"],[data-form="after-propose"],[data-act="after-join"],[data-act="after-skip"],[data-act="join"]').count(),0,'Unexpected additional session')
  }
  const noOverflow = async screen=>{
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)
    assert(overflow<=1,screen+' has '+overflow+' pixels of horizontal overflow')
  }
  const openAdviser = async()=>{
    // The tracker and the assigned case list can both lead to this same case.
    if(await button('advisor').isVisible())await act('advisor')
    if(!await form('adv-summary').isVisible() && await button('advisor').isVisible())await act('advisor')
    await theme('premium')
  }
  try{
    await page.goto(url+'#'+lang)
    await visible('.bar [data-act="slide:3"]').waitFor()
    assert.equal(await main.locator('#slides .scene').count(),4)
    assert.equal(await main.locator('.impact .totals strong').count(),2)
    await visible('.bar [data-act="slide:3"]').click()
    await visible('.deckDots [data-act="slide:3"][aria-current=step]').waitFor()
    await page.locator('.sampleAccounts > summary').click()
    await form('signin').waitFor()
    assert.equal(await form('signin').locator('[data-act^="account:"]').count(),3)
    assert((await button('account:'+identity).innerText()).includes(ownName))
    await noOverflow('Sign-in')
    await act('account:'+identity)
    await submit('signin')
    await button('route:'+route).waitFor()
    await theme(participantTheme)
    assert.equal(await page.locator('html').getAttribute('dir'),ar?'rtl':'ltr')
    await noOverflow('Entry')
    await act('route:'+route)
    assert.equal(await main.locator('[name=identity]').count(),0)
    if(known){
      await form('register').locator('[name=first]').fill(first)
      await submit('register')
    }else{
      assert.equal(await main.locator('form[data-form=register],[name=first]').count(),0)
    }
    await button('sample').waitFor()
    await act('sample')
    await act('priorities')
    await noOverflow('Priorities')
    const topics=['home','work','kids','faith','money','fam','life','pers','int']
    const sheet=page.locator('#sheet[open]')
    assert.equal(await main.locator('.priorityList [data-act^="helpPriority:"]').count(),topics.length)
    const selections=()=>main.locator('.priorityList [aria-pressed=true]').evaluateAll(nodes=>nodes.map(n=>n.dataset.act))
    const beforeHelp=await selections()
    assert.equal(beforeHelp.length,topics.length)
    for(const topic of topics){
      const title=await main.locator('#priority-'+topic).innerText()
      const help=button('helpPriority:'+topic)
      assert((await help.getAttribute('aria-label')).includes(title))
      assert.equal(await help.getAttribute('aria-haspopup'),'dialog')
      await help.click()
      assert.equal(await sheet.locator('#dialogTitle').innerText(),title)
      const meaning=await sheet.locator('p').innerText()
      assert.match(meaning,ar?/[\u0600-\u06ff]/:/[a-z]/i)
      await sheet.locator('[data-act=close]').click()
    }
    await act('helpPriority:levels')
    assert.equal(await sheet.locator('p').count(),4)
    assert.match(await sheet.innerText(),/50[%٪]/)
    await noOverflow('Priority levels')
    await page.keyboard.press('Escape')
    await sheet.waitFor({state:'hidden'})
    assert.deepEqual(await selections(),beforeHelp,'Opening explanations changed the priorities')
    await act('review')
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
    await act('home')
    await visible('#slides').waitFor()
    await noLeak()
    await visible('.bar [data-act=resume]').click()
    await button('confirm').waitFor()
    await theme(participantTheme)
    assert((await content()).includes(privateText),'Resume lost a custom answer')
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
    const consent=form('after-consent')
    await consent.waitFor()
    await noLeak()
    await noOverflow('Optional session')
    const approvals=['consent','partner','parentA','parentB'].map(name=>consent.locator('input[type=checkbox][name='+name+']'))
    for(const approval of approvals){
      assert.equal(await approval.isChecked(),false)
      assert(await approval.evaluate(n=>n.required))
    }
    let callText=''
    if(takeCall){
      for(const approval of approvals)await approval.check()
      for(const approval of approvals){
        // Omit each approval in isolation, including each family's guardian.
        await approval.uncheck()
        assert.equal(await consent.evaluate(f=>f.checkValidity()),false)
        if(await consent.locator('button[type=submit]').isEnabled())await submit('after-consent')
        assert(await consent.isVisible())
        assert.equal(await form('after-propose').isVisible(),false)
        await approval.check()
      }
      await submit('after-consent')
      await form('after-propose').locator('[name=slot]').selectOption({index:1})
      await submit('after-propose')
      await act('after-join')
      await visible('.guests').waitFor()
      callText=await main.locator('.call').innerText()
      assert(!callText.includes(ownName),'Own name visible during call')
      await noLeak()
      await noOverflow('Guided conversation')
      await act('after-leave')
      await act('after-call:end')
    }else{
      await act('after-skip')
    }
    await button('advisor').waitFor()
    await noMoreSessions()
    await noLeak()
    await openAdviser()
    await form('adv-summary').waitFor()
    assert((await content()).includes(privateText),'Submitted answer missing from the adviser view')
    await act('tracker')
    await theme(participantTheme)
    await noLeak()
    await openAdviser()
    await submit('adv-summary')
    await main.locator('[role=status] article.plan').first().waitFor()
    await noOverflow('Adviser')
    await form('adv-recommend').locator('select[name=value]').selectOption('1')
    await submit('adv-recommend')
    await button('proceed').waitFor()
    await theme(participantTheme)
    await noLeak()
    await act('proceed')
    assert.equal(await button('met').isVisible(),false,'One person cannot decide for both')
    await act('proceed')
    await button('met').waitFor()
    const revealedName = await main.locator('h2 bdi:visible').last().innerText()
    if(known)assert.equal(revealedName,first)
    assert(revealedName.trim())
    if(takeCall)assert(!callText.includes(revealedName),'Partner name visible during call')
    await act('met')
    await openAdviser()
    await act('record')
    await button('after-finish').waitFor()
    await theme(participantTheme)
    assert((await content()).includes(ownName),'Participant name missing from the plan')
    assert((await content()).includes(revealedName),'Handoff changed the partner')
    await noLeak()
    await noMoreSessions()
    await noOverflow('Engagement plan')
    assert.equal(await button('after-report').isVisible(),takeCall)
    if(takeCall){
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
    }else{
      assert((await content()).includes(ar?'تمرين عام':'General exercise'))
      assert.equal(await main.locator('[name=conversation],[data-act="after-report"]').count(),0)
    }
    await noMoreSessions()
    await act('after-finish')
    await button('after-finish').waitFor({state:'hidden'})
    await act('menu')
    await act('signout')
    await page.locator('.sampleAccounts > summary').click()
    await form('signin').waitFor()
    await visible('.deckDots [data-act="slide:3"][aria-current=step]').waitFor()
    assert.equal(await button('resume').isVisible(),false)
    await noLeak()
    assert.deepEqual(errors,[])
    console.log('Passed',lang,route,mobile?'mobile':'desktop',takeCall?'one call':'skipped')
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
