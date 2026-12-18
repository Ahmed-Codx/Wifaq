const {chromium}=require('playwright'),{DatabaseSync}=require('node:sqlite'),{readFileSync}=require('node:fs'),{resolve}=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const {default:worker}=await import('./worker.mjs');const db=new DatabaseSync(':memory:');
 for(const f of ['0000_feedback','0001_counts','0002_surveys','0003_private_pilot','0004_pilot_speech','0005_assignments','0006_chemistry','0007_final_step'])db.exec(readFileSync(resolve(__dirname,'drizzle/'+f+'.sql'),'utf8'));
 const env={WIFAQ_ADVISER_EMAIL:'qa@local.test',DB:{prepare(sql){const s=db.prepare(sql),bind=(...a)=>({first:()=>s.get(...a),all:()=>({results:s.all(...a)}),run:()=>s.run(...a)});return {...bind(),bind}},batch:ss=>ss.map(s=>s.run())}};
 const http=require('node:http')
 // Browser AudioWorklet loads bypass Playwright route interception.
 const server=http.createServer((req,res)=>{
   if(req.url!=='/pilot-capture.js'){res.writeHead(404);return res.end()}
   res.writeHead(200,{'Content-Type':'text/javascript','Content-Security-Policy':"default-src 'none'"})
   res.end(readFileSync(resolve(__dirname,'pilot-capture.js')))
 })
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const base='http://127.0.0.1:'+server.address().port
 const b=await chromium.launch({channel:'chrome',args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',...(process.env.WIFAQ_TEST_SPEECH?['--use-file-for-fake-audio-capture='+process.env.WIFAQ_TEST_SPEECH]:[])]});const errors=[];let serial=0;
 async function page(adviser=false,width=390){const number=++serial,context=await b.newContext({viewport:{width,height:860},permissions:['microphone']});await context.route(base+'/**',async route=>{const q=route.request(),headers={...q.headers(),'CF-Connecting-IP':'qa-'+number,...(adviser==='friend'?{'oai-authenticated-user-id':'qa-friend','oai-authenticated-user-email':'friend@example.test'}:adviser?{'oai-authenticated-user-id':'qa-owner','oai-authenticated-user-email':'qa@local.test'}:{})};try{
  if(new URL(q.url()).pathname==='/pilot-capture.js')return route.fulfill({contentType:'text/javascript',body:readFileSync(resolve(__dirname,'pilot-capture.js'))})
  if(new URL(q.url()).pathname==='/pilot-speech.js'){
   // Fake speech only in this offline UI test. The real model has its own online test.
   const code=process.env.WIFAQ_MODEL_QA?readFileSync(resolve(__dirname,'pilot-speech-worker.js')):`self.onmessage=({data:m})=>{if(m.type==='load')postMessage({type:'ready'});else if(m.audio instanceof Float32Array&&m.audio.length)postMessage({type:'result',id:m.id,text:'We should have a small wedding'})}`
   return route.fulfill({contentType:'text/javascript',body:code,headers:{'Content-Security-Policy':"default-src 'none'; script-src 'self' 'wasm-unsafe-eval' blob:; connect-src https://cdn.jsdelivr.net; worker-src 'none'"}})
  }
  if(['/adviser','/private','/join'].includes(new URL(q.url()).pathname)){await route.fulfill({status:200,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Permissions-Policy':'microphone=(self), camera=()'},body:readFileSync(resolve(__dirname,'../../output/Wifaq-Private-Pilot.html'))});return}const response=await worker.fetch(new Request(q.url(),{method:q.method(),headers,...(q.method()==='POST'?{body:q.postData()}:{} )}),env);await route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:Buffer.from(await response.arrayBuffer())})}catch(err){errors.push(err.message);await route.abort()}});const p=await context.newPage();p.on('pageerror',err=>errors.push(err.message));p.on('console',msg=>{if(['warning','error'].includes(msg.type()))console.error(msg.text().slice(0,130))});p.setDefaultTimeout(10000);return p}
 const post=(p,route,body)=>p.evaluate(async({route,body})=>{const r=await fetch('/api/pilot'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});return {status:r.status,...await r.json()}},{route,body});
 const fits=async p=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'mobile overflow');
 try{
 const anonymous=await page();await anonymous.goto(base+'/adviser');await anonymous.getByRole('link',{name:'Adviser sign-in',exact:true}).waitFor();await fits(anonymous);
 const adviser=await page(true,1440);await adviser.goto(base+'/adviser');await adviser.locator('[name=label]').fill('Couple A');await adviser.locator('[data-form=create] button').click();await adviser.locator('span.code').first().waitFor();const links=await adviser.locator('span.code').allTextContents();assert.equal(links.length,2);await adviser.click('[data-action=dismiss-invites]');await adviser.waitForFunction(()=>!document.body.hasAttribute('aria-busy'));await adviser.locator('[name=label]').fill('Couple B');await adviser.locator('[data-form=create] button').click();await adviser.locator('span.code').first().waitFor();await adviser.click('[data-action=dismiss-invites]');await adviser.waitForFunction(()=>!document.body.hasAttribute('aria-busy'));
 // Owner, guest and both participants use isolated profiles.
 const idle=p=>p.waitForFunction(()=>!document.body.hasAttribute('aria-busy'))
 adviser.on('dialog',async d=>{await d.accept()})
 await adviser.fill('[data-form=adviser] input','friend@example.test')
 await adviser.click('[data-form=adviser] button')
 await adviser.locator('#adviserShare').waitFor()
 const friend=await page('friend',320)
 await friend.goto(base+'/adviser')
 await friend.click('[data-action=accept-adviser]')
 await friend.locator('.inboxEmpty').waitFor()
 assert.equal(await friend.locator('[data-form=adviser],[data-form=create]').count(),0)
 await adviser.reload()
 const card=adviser.locator('.inboxCase').filter({hasText:'Couple B'})
 await card.locator('select').selectOption({label:'friend@example.test'})
 await card.locator('[data-form=assign] button').click()
 await card.locator('div.inboxSummary').waitFor()
 assert.equal(await card.locator('.inboxChemistry').count(),0)
 await adviser.screenshot({path:'/private/tmp/wifaq-assign-owner.png',fullPage:true})
 await friend.reload()
 await friend.locator('[data-stage=invited]').waitFor()
 assert.equal(await friend.locator('.inboxCase').count(),1)
 assert.match(await friend.locator('.inboxCase').innerText(),/Couple B/)
 assert.equal(await friend.locator('.inboxChemistry').innerText(),'Chemistry pending')
 await friend.click('#language')
 await idle(friend)
 await fits(friend)
 await friend.click('#inboxBell')
 await friend.locator('[data-action^="seen:"]').first().click()
 await friend.waitForFunction(()=>!document.querySelector('#inboxCount').textContent)
 await fits(friend)
 await friend.keyboard.press('Escape')
 await friend.screenshot({path:'/private/tmp/wifaq-assign-ar.png',fullPage:true})
 await friend.locator('button.inboxSummary').click()
 await friend.locator('[data-action=cases]').waitFor()
 assert.equal(await friend.locator('[data-action=delete-case]').count(),0)
 await card.locator('[data-action^="audit:"]').click()
 await card.locator('.inboxAudit').getByText('friend@example.test').first().waitFor()
 await adviser.locator('[data-action^="revoke-adviser:"]').click()
 await card.locator('button.inboxSummary').waitFor()
 await friend.waitForFunction(()=>!document.querySelector('[data-action=cases]')&&!document.querySelector('#inboxBell'),null,{timeout:16000})
 assert.ok(!(await friend.locator('body').innerText()).includes('Couple B'))
 console.log('Passed invited adviser acceptance, assignment, Arabic inbox, read receipt, activity log and removal from an open case.')
 await adviser.locator('[data-action^="case:"]').filter({hasText:'Couple A'}).click();await adviser.getByRole('heading',{name:'Couple A',exact:true}).waitFor();
 const participants=[];
 for(let i=0;i<2;i++){const p=await page(false,i?320:390);await p.goto(links[i]);await p.locator('[name=name]').fill(i?'مشاركة تجريبية':'Trial person');await p.selectOption('[name=gender]',i?'F':'M');await p.check('[name=consent]');await p.locator('[data-form=join] button').click();await p.locator('[data-action=saved-code]').waitFor();const code=await p.locator('span.code').textContent();assert.equal(code.length,48);assert.equal(new URL(p.url()).hash,'');await p.click('[data-action=saved-code]');await p.click('[data-action=question]');await p.click('[data-action="answer:0"]');await p.waitForFunction(()=>document.querySelector('#questionTitle')?.textContent.includes('Highest education'));await p.locator('summary').click();await p.locator('[name=custom]').fill('My own answer');await p.locator('[data-form=custom] button').click();await p.waitForFunction(()=>document.querySelector('#questionTitle')?.textContent.includes('Work sector'));await fits(p);await p.click('[data-action=dashboard]');
 const rows=JSON.parse(readFileSync(resolve(__dirname,'questions.json'),'utf8')),answers=Object.fromEntries(rows.map(q=>[q.id,{value:0}]));answers.q24={value:i?2:0};answers.q34={value:i?1:0};answers.q25={value:i?1:0};answers.q19=i?{value:'custom',custom:'Put money aside first'}:{value:0};answers.q37={value:'custom',custom:'Must stay private'};const id=await p.evaluate(async()=> (await (await fetch('/api/pilot/me')).json()).member.caseId);assert.equal((await post(p,'/answers',{caseId:id,answers})).status,200);await p.reload();await p.click('[data-action=question]');await p.locator('[data-action=submit-answers]').waitFor();await p.click('[data-action="edit:0"]');await p.click('[data-action=dashboard]');
 assert.equal((await post(p,'/answers',{caseId:id,answers,submit:true})).status,200);await p.reload();await p.check('[data-form=consent] [name=consent]');await p.check('[data-form=consent] [name=guardian]');await p.locator('[data-form=consent] button').click();await p.waitForFunction(()=>document.querySelector('[name=consent]')?.checked===true);assert.ok(!await p.locator('body').textContent().then(s=>s.includes('Must stay private')));await fits(p);participants.push(p)}

 await adviser.reload()
 const scored=adviser.locator('.inboxCase').filter({hasText:'Couple A'})
 const cardMark=await scored.locator('.inboxChemistry bdi').innerText()
 assert.match(cardMark,/^\d+%$/)
 assert.equal(await card.locator('.inboxChemistry').innerText(),'Chemistry pending')
 assert.doesNotMatch(await scored.innerText(),/Must stay private|Put money aside first/)
 await adviser.screenshot({path:'/private/tmp/wifaq-cases-chemistry.png',fullPage:true})
 await adviser.setViewportSize({width:320,height:860})
 await adviser.click('#language')
 await scored.locator('.inboxChemistry').filter({hasText:'التقارب'}).waitFor()
 assert.equal(await scored.locator('.inboxChemistry bdi').innerText(),cardMark)
 await fits(adviser)
 await adviser.screenshot({path:'/private/tmp/wifaq-cases-chemistry-ar.png',fullPage:true})
 await adviser.click('#language')
 await scored.locator('.inboxChemistry').filter({hasText:'Chemistry'}).waitFor()
 await adviser.setViewportSize({width:1440,height:860})
 await scored.locator('button.inboxSummary').click()
 const chemistry=adviser.locator('.chemistry')
 await chemistry.getByRole('heading',{name:'Chemistry report',exact:true}).waitFor()
 await chemistry.getByText('Private',{exact:true}).waitFor()
 assert.equal(await chemistry.locator('.chemistryScore strong').innerText(),cardMark)
 await chemistry.getByText('Small differences',{exact:true}).click()
 await chemistry.getByText('60/100',{exact:true}).waitFor()
 await chemistry.getByText('66.7/100',{exact:true}).waitFor()
 for(const p of participants)assert.equal(await p.locator('.chemistry').count(),0)
 await chemistry.locator('#chemistryConfirm').check()
 await chemistry.locator('[data-action=publish-chemistry]').click()
 for(const p of participants)await p.locator('.chemistry').getByRole('heading',{name:'Chemistry report',exact:true}).waitFor()
 for(const p of participants){
  await p.locator('.chemistry').getByText('Small differences',{exact:true}).click()
  await p.locator('.chemistry').getByText('60/100',{exact:true}).waitFor()
 }
 const scores=await Promise.all([adviser,...participants].map(p=>p.locator('.chemistryScore strong').innerText()))
 assert.ok(scores.every(n=>n===scores[0]))
 for(const p of participants){
  const text=await p.locator('.chemistry').innerText()
  assert.ok(!text.includes('Must stay private')&&!text.includes('Put money aside first'))
 }
 await adviser.screenshot({path:'/private/tmp/wifaq-chemistry-adviser.png',fullPage:true})
 await participants[1].click('#language')
 await participants[1].locator('.chemistry').getByRole('heading',{name:'تقرير التقارب',exact:true}).waitFor()
 await fits(participants[1])
 await participants[1].screenshot({path:'/private/tmp/wifaq-chemistry-ar.png',fullPage:true})
 await participants[1].click('#language')
 await adviser.click('[data-action=hide-chemistry]')
 for(const p of participants)await p.waitForFunction(()=>!document.querySelector('.chemistry'))
 console.log('Passed private chemistry report, explicit publish to both, Arabic shared summary and withdrawal.')
 await adviser.click('[data-action="focus:minor"]')
 await adviser.locator('#topicFilter').selectOption('q34')
 await adviser.locator('.focusCard').getByText('60/100',{exact:true}).waitFor()
 await adviser.click('[data-action="focus:differ"]')
 assert.equal(await adviser.inputValue('#topicFilter'),'q24')
 await adviser.click('[data-action="focus:clarify"]')
 assert.match(await adviser.locator('.modelNote').textContent(),/Possible agreement/)
 assert.equal(await adviser.locator('.guide').getByText('Must stay private').count(),0)
 await adviser.click('[data-action=compare]');await adviser.getByText('Must stay private',{exact:true}).first().waitFor();await adviser.screenshot({path:'/private/tmp/wifaq-private-comparison.png',fullPage:false});await adviser.click('[data-action=dashboard]');await adviser.locator('[name=topic]').fill('Family expectations');await adviser.locator('[data-form=session] button').first().click();await adviser.locator('[data-action=join-audio]').waitFor();
 for(const p of participants)await p.locator('[data-action=join-audio]').waitFor();
 for(const p of [adviser,...participants])await p.click('[data-action=join-audio]');
 for(const p of [adviser,...participants])await p.waitForFunction(()=>document.querySelectorAll('#audio audio').length===2,{},{timeout:30000});
 for(const p of [adviser,...participants])await p.waitForFunction(()=>rtc?.others.every(id=>rtc.peers[id]?.connectionState==='connected'&&rtc.received[id]>0),{},{timeout:30000});
 console.log('All three browsers received audio bytes from each other.')
 // A browser can connect and still require a separate playback gesture.
 await participants[0].evaluate(()=>{
  const id=rtc.others[0],audio=document.getElementById('audio-'+id)
  const real=audio.play.bind(audio);let blocked=true
  audio.play=()=>blocked?Promise.reject(new DOMException('User gesture required','NotAllowedError')):real()
  rtc.blocked.add(id)
  window.releasePlayback=()=>{blocked=false}
  updateAudioStatus(rtc)
 })
 await participants[0].getByText('Your browser paused playback. Tap Enable sound to hear the call.',{exact:true}).waitFor()
 await participants[0].evaluate(()=>window.releasePlayback())
 await participants[0].click('[data-action=enable-sound]')
 await participants[0].waitForFunction(()=>rtc.blocked.size===0)
 assert.equal(await adviser.locator('[data-action=enable-ai]').count(),0)
 for(const p of participants){
  assert.equal(await p.locator('#guideBody').count(),0)
  await p.click('[data-action=allow-speech]')
  await p.locator('[data-action=deny-speech]').waitFor()
 }
 await adviser.locator('[data-action=enable-ai]').waitFor()
 await adviser.click('[data-action=enable-ai]')
 await adviser.waitForFunction(()=>document.querySelector('.heard')||document.querySelector('#speechControls')?.innerText.includes('unavailable'),null,{timeout:process.env.WIFAQ_MODEL_QA?105000:12000})
 assert.ok(await adviser.locator('.heard').count(),await adviser.locator('#speechControls').innerText())
 if(process.env.WIFAQ_MODEL_QA&&process.env.WIFAQ_TEST_SPEECH)await adviser.waitForFunction(()=>document.querySelector('.heard')?.innerText.toLowerCase().includes('family'),null,{timeout:65000})
 if(!process.env.WIFAQ_MODEL_QA){
  // Default Chromium fake input is too brief for voice activity detection.
  if(!process.env.WIFAQ_TEST_SPEECH)await adviser.evaluate(()=>{
   for(const id of Object.keys(rtc.remoteStreams)){
    const tone=rtc.context.createOscillator()
    const output=rtc.context.createMediaStreamDestination()
    tone.connect(output)
    rtc.remoteStreams[id]=output.stream
    attachSpeech(output.stream,id,rtc)
    tone.start()
    tone.stop(rtc.context.currentTime+1)
   }
  })
  await adviser.waitForFunction(()=>document.querySelector('.heard')?.innerText.includes('Possible agreement'),null,{timeout:28000})
  await adviser.click('[data-action="inspect:q20"]')
  assert.equal(await adviser.inputValue('#topicFilter'),'q20')
 }
 await adviser.evaluate(()=>window.scrollTo(0,0))
 await adviser.screenshot({path:'/private/tmp/wifaq-private-adviser.png'});await participants[1].screenshot({path:'/private/tmp/wifaq-private-phone.png'});
 await participants[0].click('[data-action=deny-speech]')
 await adviser.waitForFunction(()=>!document.querySelector('.heard')&&!document.querySelector('[data-action=enable-ai]'))
 await adviser.click('#language')
 await adviser.setViewportSize({width:375,height:840})
 await fits(adviser)
 await adviser.screenshot({path:'/private/tmp/wifaq-ar-adviser.png',fullPage:true})
 await adviser.setViewportSize({width:1440,height:900})
 await adviser.click('#language')
 await adviser.locator('[name=topic]').fill('Shared plans');await adviser.locator('[data-form=session] button').first().click();for(const p of participants)await p.getByRole('heading',{name:'Shared plans',exact:true}).waitFor();
 await adviser.click('[data-action=end-session]');await adviser.locator('[name=report]').fill('We discussed family expectations. This is an adviser opinion; the decision remains yours.');await adviser.locator('[data-form=report] input[type=checkbox]').check();await adviser.locator('[data-form=report] button').click();await participants[0].getByRole('heading',{name:'Shared adviser report'}).waitFor();
 await participants[0].bringToFront()
 await participants[0].waitForFunction(()=>data.self.finalSeen)
 assert.ok(db.prepare('SELECT sum(final_seen) AS n FROM pilot_members').get().n>=1)
 await participants[0].selectOption('[name=rating]','8');await participants[0].selectOption('[name=community]','9');await participants[0].locator('[data-form=survey] button').click();await participants[0].getByText('Feedback saved. Thank you.',{exact:true}).waitFor();await participants[1].click('#language');await participants[1].getByRole('heading',{name:'تقرير المستشار المشترك'}).waitFor();await fits(participants[1])
 await participants[1].bringToFront()
 await participants[1].waitForFunction(()=>data.self.finalSeen)
 const aggregates=await participants[1].evaluate(async()=> (await (await fetch('/api/counts')).json()).invited)
 assert.deepEqual(aggregates,{registered:2,completed:2,responses:1,enjoyment:null,community:null,overall:null})
 assert.deepEqual(errors,[]);console.log('Passed real private UI: adviser entry, two cases, independent phone registrations, saved secret codes, automatic/custom questionnaire, private comparison, both consents, three-browser audio mesh, live topics, shared report and survey; Arabic at 320px. Only synthetic data and fake microphones.');
 }catch(err){for(const p of b.contexts().flatMap(c=>c.pages()))console.error('QA page',new URL(p.url()).pathname,await p.locator('#error').textContent().catch(()=>''));console.error('QA adapter errors',errors);throw err}finally{await b.close();server.close();db.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
