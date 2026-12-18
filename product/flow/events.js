function isEngagementPhase(){return engagementEntry()||!!current()?.engagement}
function steps(){
 return isEngagementPhase()?[t('الشريك','Your partner'),t('الاستبيانان الخاصّان','Private questionnaires'),t('الموافقات','Programme consent'),t('الجلسات','Adviser sessions'),t('التقرير','Shared report'),t('التقييم','Survey')]:[t('البداية','Your path'),t('الاستبيان','Questionnaire'),t('الأولويات','Priorities'),t('الاختيار','Matching'),t('القرار','Your choice'),t('الخِطبة','Engagement')]
}
const group=()=>{
 if(isEngagementPhase()){
  if(model.screen==='finish')return 5
  if(['register','paths'].includes(model.screen))return 0
  if(['intro','question','priorities','review','partner-intake'].includes(model.screen))return 1
  const e=current()?.engagement
  if(e?.report)return 4
  return e&&engagementApproved(e)?3:2
 }
 return ({paths:0,register:0,intro:1,question:1,priorities:2,review:2,matches:3,named:3,waiting:3,reply:3,declined:3,tracker:4,cases:4,advisor:4,session:4,cooling:4,after:5,finish:5})[model.screen]
}
function rail(){
 if(staff())return staffRail()
 const n=group()
 return `<aside class="rail"><h2 class="phase">${t('المرحلة','Phase')} 0${isEngagementPhase()?2:1} · ${pageLabels()[isEngagementPhase()?2:1]}</h2><ol>${steps().map((title,i)=>`<li ${i===n?'aria-current="step"':i<n?'class="done"':''}><span>${i<n?icon('check',16):i+1}</span><b>${title}</b></li>`).join('')}</ol></aside>`
}
const staff=()=>['advisor','cases','engagement-advisor'].includes(model.screen)
function side(){
 const c=current()
 if(staff())return ''
 const action=model.screen==='tracker'?btn('cases',t('لوحة المستشارة','Adviser console'),'headset','secondary'):
 model.screen==='question'&&!model.editing?link('fill',t('أكمل بأمثلة','Fill remaining'),'sparkles'):''
 const photo=theme()
 return `<aside class="side"><img src="${art[photo]}" alt="">
 <strong>${model.screen==='reply'?t('الطرف الآخر','Other participant'):local(demoName(me()))}</strong>
 <small>${sample()}${c?' · '+c.id:''}</small>
 ${action}
 ${link('privacy',t('الخصوصية','Privacy'),'shield-check')}</aside>`
}
function render(){
 switch(model.screen){
  case 'paths':return pathScreen()
  case 'partner-intake':return intakePartner()
  case 'engagement':return engagementView()
  case 'engagement-advisor':return engagementAdviser()
  case 'register':return registration()
  case 'intro':return intro()
  case 'question':return questionView()
  case 'priorities':return priorities()
  case 'review':return review()
  case 'matches':return matches()
  case 'named':return named()
  case 'waiting':case 'reply':return waiting()
  case 'tracker':return tracker()
  case 'cases':return adviserAccount()?desk():caseList()
  case 'advisor':return staffCase()
  case 'cooling':case 'declined':return resolution()
  case 'session':case 'after':return After.render(model.after)
  case 'finish':return finishScreen()
 }
}
function header(){
 return `<div class="wrap bar"><button class="logo" data-act="home" aria-label="${t('وِفاق · الرئيسية','Wifaq · Home')}"><img alt="" width="44" height="39" src="${markFor(theme())}">${t('وِفــاق','Wifaq')}</button>
 <div class="actions"><a class="privateAdviser" href="/adviser" aria-label="${t('دخول المستشار الأسري','Adviser sign-in')}">${t('المستشار','Adviser')}</a>${model.account?btn('demoMenu',t('اختصار العرض','Demo shortcuts'),'list','link demoLaunch',`data-short="${t('عرض','Demo')}" aria-haspopup="dialog" title="${t('اختصارات العرض','Demo shortcuts')}" aria-label="${t('اختصارات العرض','Demo shortcuts')}"`):''}${model.screen==='start'?(model.returnTo?btn('resume',t('متابعة','Resume')):btn('slide:3',t('تسجيل الدخول','Sign in'))):accountBar()}
 ${btn('lang',t('English','العربية'),'globe','link language',`lang="${t('en','ar')}"`)}</div></div>`
}
function show(keep=false){
 ui.lang=model.lang
 document.documentElement.lang=ui.lang
 document.documentElement.dir=t('rtl','ltr')
 applyTheme()
 document.title=t('وِفاق · رحلة الزواج','Wifaq · Marriage journey')
 $('.skip').textContent=t('انتقل إلى المحتوى','Skip to content')
 $('#top').innerHTML=header()
 document.body.classList.toggle('onHome',model.screen==='start')
 const main=$('#main')
 main.innerHTML=model.screen==='start'?start():`<div class="wrap workspace"><div class="layout ${staff()?'staffLayout':''}">${rail()}<section class="panel" data-screen="${model.screen}">${render()}</section>${side()}</div></div>`
 if(model.presenting)main.insertAdjacentHTML('afterbegin',demoBanner())
 if(model.screen==='start'){prepareSlides(keep?sceneIndex:0);refreshCounts()}
 else mountFeedback()
 storeState()
 if(!keep){
   window.scrollTo(0,0)
   ;($('#questionTitle')||main).focus({preventScroll:true})
 }
}
function navigate(screen){
 model.screen=screen
 show()
}
function popup(title,html){
 sheet.innerHTML=`<div class="split"><h2 id="dialogTitle">${title}</h2>${mini('close',t('إغلاق','Close'),'x')}</div>${html}`
 if(!sheet.open)sheet.showModal()
 sheet.scrollTop=0
}
let toastTimer
function say(message){
 clearTimeout(toastTimer)
 $('#status').textContent=message
 toastTimer=setTimeout(()=>$('#status').textContent='',3800)
}
function fill(overwrite){
 const seed=Matching.seed(questions).users[model.id]
 model.draft=overwrite?{}:model.draft
 model.draft={...seed.answers,...model.draft}
 if(model.draft.q1===0)delete model.draft.q2
 else model.draft.q2??=0
 if(overwrite)model.priorities=seed.priorities
 model.editing=false
 navigate('review')
}
function advance(){
 if(model.editing){
  model.editing=false
  return navigate('review')
 }
 if(model.i+1>=qlist().length)return navigate('priorities')
 model.i++
 show()
}
function write(value){
 const q=qs()
 model.draft[q.id]=value
 if(q.id==='q1'&&value===0)delete model.draft.q2
 advance()
}
function baseline(){
 if(me().state!=='available')return
 const p=me()
 if(p.version)Matching.invalidate(model.db,p.id)
 p.answers=structuredClone(model.draft)
 p.priorities={...model.priorities}
 p.updatedAt=now()
 p.version=(p.version||0)+1
 if(engagementEntry())return directSubmit()
 model.saved=false
 navigate(known()?'named':'matches')
}
function run(action,data={}){
 if(action==='close')return sheet.close()
 if(action.startsWith('eng-')){if(sheet.open)sheet.close();return engagementHandle(action,data)}
 if(adviserAccount()&&!['menu','signout','reset','home','restart','resume','up','down','slide','lang','how','privacy','cases','advisor','adv-summary','adv-recommend','demoMenu','demoJump','demoExit','processMap'].includes(action.split(':')[0]))return
 if(action==='lang'){
  const inputs=[...document.querySelectorAll('main input,main textarea,main select')].map(e=>[e.value,e.checked])
  const expanded=[...document.querySelectorAll('main details')].map(e=>e.open)
  const own=$('#customEditor')&&!$('#customEditor').hidden
  model.lang=t('en','ar')
  if(location.hash){try{history.replaceState(null,'',location.pathname)}catch{}}
  show(true)
  document.querySelectorAll('main input,main textarea,main select').forEach((e,i)=>{
    if(inputs[i]&&e.type!=='file'){e.value=inputs[i][0];e.checked=inputs[i][1]}
  })
  document.querySelectorAll('main details').forEach((e,i)=>e.open=!!expanded[i])
  if(own){$('#customEditor').hidden=false;$('[data-act="custom"]').setAttribute('aria-expanded','true')}
  return
 }
 if(action.startsWith('after-')&&['session','after'].includes(model.screen)){
  const s=model.after,c=current()
  After.handle(action,data,s)
  if(model.screen==='session'){
   if(s.closed){
    Matching.stop(model.db,me().id,'personal',now())
    return navigate('cooling')
   }
   if(s.skipped||s.sessionsCompleted===1){
    if(!s.skipped)c.sessions=[{id:'joint',completedAt:now(),duration:s.conversationSeconds}]
    setStage(c,'decision')
    return navigate('tracker')
   }
  }
  if(s.done){
   if(!s.closed)countStep('complete')
   return navigate('finish')
  }
  return show()
 }
 if(action.startsWith('adv-')&&['advisor','engagement-advisor'].includes(model.screen)){
  const c=current()
  const result=Advisor.handle(c,envFor(c),action,data)
  if(result)return navigate(adviserAccount()?'cases':result)
  show(true)
  $('.stack[role=status]')?.scrollIntoView({block:'center'})
  return
 }
 const [key,arg,val]=action.split(':')
 const p=me(),c=current(),db=model.db
 if(sheet.open)sheet.close()
 switch(key){
 case 'processMap':return popup(t('خريطة وِفاق','Wifaq process map'),processMap())
 case 'choose':if(['matching','engagement'].includes(arg)){model.entry=arg;show();goSlide(3,true)}return
 case 'changeEntry':delete model.entry;show();return goSlide(3,true)
 case 'partnerBegin':return partnerBegin()
 case 'demoMenu':return demoMenu()
 case 'demoJump':return demoJump(arg)
 case 'demoExit':return demoExit()
 case 'home':
  if(model.screen==='start')return goSlide(0)
  if(model.after?.inCall)model.after.booking.paused=true
  const es=current()?.engagement&&activeEngagement(current().engagement);if(es?.status==='live')es.paused=true
  model.returnTo=model.screen
  return navigate('start')
 case 'resume':{
  if(!model.returnTo)return
  const screen=model.returnTo
  delete model.returnTo
  navigate(screen)
  return tick()
 }
 case 'slide':return goSlide(Number(arg))
 case 'up':return goSlide(sceneIndex-1)
 case 'down':return goSlide((sceneIndex+1)%4)
 case 'restart':return popup(t('مسح التجربة الحالية؟','Clear this demo?'),btn('reset',t('البدء من جديد','Start again'),'refresh-cw')+link('close',t('إلغاء','Cancel')))
 case 'helpPriority':return priorityHelp(arg)
 case 'how':
  return popup(t('رحلتك مع وِفاق','Your journey with Wifaq'),
   `<div class="stack">${[t('استبيان واحد ثم اختيار متبادل.','One questionnaire, then mutual selection.'),t('جلسة اختيارية قبل الخِطبة بموافقتكما وموافقة وليّ أمر من كل أسرة.','One optional call before engagement needs both people’s consent and one guardian’s approval per family.'),t('من لديه شريك يدخل مباشرة لجلسات الخِطبة. يعيد القادم من الترشيحات استخدام استبيانه.','People with a partner enter engagement preparation directly. Matching participants reuse their submissions.')].map((x,i)=>`<div class="line"><span><b>${i+1}</b>${x}</span></div>`).join('')}</div>
   ${btn('close',t('فهمت','Got it'),'check')}`)
 case 'privacy':
  return popup(t('الخصوصية','Privacy'),`<p>${privacy()}</p>
  <p>${t('إجاباتك في هذا التبويب فقط. الهويّة والأدوار والموافقات والمكالمات والتقارير تجريبية.','Answers stay in this tab. Identity, roles, approvals, calls and reports are simulated.')}</p>
  ${note(t('نعدّ الحالات الخاصة والمسجّلين ومن فتحوا التقرير النهائي والتقييمات. تظهر المتوسطات بعد ثلاثة تقييمات خاصة. وتُحتسب التجربة العامة بشكل منفصل بمعرّف متصفّح عشوائي. عند إرسال ملاحظة نتلقّى نصّها واسم الصفحة واللغة.','The homepage counts private cases, registrations, final report views and survey responses. Only average ratings are shown after three private responses. A random browser ID counts demo activity separately. Sending feedback shares the note, screen name and language.'),'shield-check','sage')}`)
 case 'menu':{
  const id=staff()?'advisor':model.account
  return popup(accountName(id),`<p>${accountRole(id)} · ${sample()}</p>
  ${model.screen==='tracker'?btn('cases',t('لوحة المستشارة','Adviser console'),'headset','secondary'):''}
  ${link('processMap',t('خريطة الرحلتين','See both journeys'),'list')+link('how',t('كيف يعمل وِفاق؟','How it works'),'circle-help')+link('privacy',t('الخصوصية','Privacy'),'shield-check')}
  ${btn('reset',t('تغيير الحساب','Switch demo account'),'refresh-cw','secondary')}
  ${btn('signout',t('تسجيل الخروج','Sign out'),'log-out')}
  <small>${t('تغيير الحساب أو الخروج يمسح هذه التجربة.','Switching or signing out clears this demo.')}</small>`)
 }
 case 'account':return pickAccount(arg)
 case 'signin':return signIn()
 case 'customSignin':return customSignIn(data)
 case 'survey':return submitSurvey(data)
 case 'reset':case 'signout':
  model=fresh()
  show()
  return goSlide(3,true)
 case 'paths':return navigate('paths')
 case 'route':
  if(!['A','B'].includes(model.account)||!['known','find','engagement'].includes(arg))return
  model.route=arg;model.process=arg==='engagement'?'engagement':'matching'
  return navigate(known()||engagementEntry()?'register':'intro')
 case 'register':
  if(!(known()||engagementEntry())||!(data.first??model.first).trim())return say(t('أدخل اسمًا أولًا خياليًا.','Enter a fictional first name.'))
  model.first=(data.first||'').trim().slice(0,32)
  if(engagementEntry())model.intake={owner:model.id,partner:other(),submitted:{}}
  return navigate('intro')
 case 'begin':model.editing=false;model.i=Math.max(0,qlist().findIndex(q=>model.draft[q.id]==null));return navigate('question')
 case 'sample':return fill(true)
 case 'fill':return fill(false)
 case 'why':{
   const q=qs()
   const explain=q.type==='P'?t('للنقاش الخاص فقط. لا يُحتسب في نسبة التقارب.','Private discussion only. Excluded from matching.'):q.topic?t('نقارن تفضيلاتكما في موضوع ','Compared under ')+topic(q.topic):q.scoring==='filter'?t('نراعي تفضيلات الطرفين عند الترشيح.','We check preferences in both directions.'):t('للنبذة العامة فقط','Public profile only')
   return popup(t('لماذا نسأل؟','Why we ask'),`<p>${escape(t(q.whyAr,q.why))}</p>${note(explain,'info')+btn('close',t('متابعة','Continue'),'check')}`)
 }
 case 'custom':{
   const box=$('#customEditor')
   box.hidden=!box.hidden
   $('[data-act=custom]').setAttribute('aria-expanded',!box.hidden)
   if(!box.hidden)box.querySelector('textarea').focus()
   return
 }
 case 'customSave':return data.custom?.trim()?write({other:data.custom.trim().slice(0,100)}):say(t('الإجابة مطلوبة أولًا.','Write an answer first.'))
 case 'pick':{
   const q=qs(),i=Number(arg)
   if(!q.multi_select)return write(i)
   const selected=new Set(model.draft[q.id]||[])
   if(selected.has(i))selected.delete(i)
   else if(selected.size===3&&q.multi_select==='max_3')return say(t('يمكن اختيار ثلاثة اهتمامات كحد أقصى.','Choose up to three interests.'))
   else selected.add(i)
   if(selected.size)model.draft[q.id]=[...selected]
   else delete model.draft[q.id]
   show(true)
   document.querySelector('[data-act="'+action+'"]')?.focus({preventScroll:true})
   return
 }
 case 'multi':if(model.draft[qs().id]?.length)advance();return
 case 'prev':
  if(model.editing){model.editing=false;return navigate('review')}
  if(!model.i)return navigate('intro')
  model.i--
  return show()
 case 'last':model.i=qlist().length-1;return navigate('question')
 case 'priorities':return navigate('priorities')
 case 'level':
  if(val==='dealbreaker'&&model.priorities[arg]!==val&&Object.values(model.priorities).filter(x=>x===val).length>=3)return say(t('الحدّ الأقصى ثلاثة مواضيع أساسية.','You can mark up to three essential topics.'))
  model.priorities[arg]=val
  show(true)
  document.querySelector('[data-act="'+action+'"]')?.focus({preventScroll:true})
  return
 case 'review':case 'revise':if(p.state==='available')navigate('review');return
 case 'missing':case 'edit':
  model.i=qlist().findIndex(q=>key==='edit'?q.id===arg:model.draft[q.id]==null)
  model.editing=true
  return navigate('question')
 case 'confirm':return baseline()
 case 'saves':model.saved=!model.saved;return show()
 case 'save':Matching.save(db,p.id,arg);return show(true)
 case 'refresh':Matching.set(db,questions,p.id,true,now());return show()
 case 'clearReview':Matching.review(db,p.id);return show()
 case 'profile':return popup(t('ترشيح تجريبي','Sample introduction'),profile(person(arg),compare(p,person(arg))))
 case 'select':
  if(p.reviewRequired)return popup(t('مراجعة مطلوبة','Review required'),btn('clearReview',t('محاكاة مراجعة المستشارة','Simulate adviser review'),'headset'))
  return popup(t('هل تودّ المتابعة؟','Send an introduction?'),`<p>${t('يبقى طلب واحد فقط قيد الانتظار حتى الرد أو انقضاء خمسة أيام.','You can have one active request until a reply arrives or five days pass.')}</p>
  ${btn('send',t('تأكيد الاختيار','Confirm selection'),'check','primary','data-id="'+arg+'"')+link('close',t('رجوع','Back'))}`)
 case 'send':{
  const s=Matching.select(db,questions,p.id,data.id,known(),now())
  model.pending=s.id
  return navigate('waiting')
 }
 case 'expire':model.offset+=5*day;return tick()
 case 'reply':case 'waiting':return navigate(key)
 case 'accept':case 'decline':{
  const s=db.selections[model.pending]
  const nextCase=Matching.respond(db,s.to,key==='accept',now())
  if(!nextCase){model.expired=false;return navigate('declined')}
  Object.assign(nextCase,{sessions:[],recommendations:{},decisions:{},stages:{}})
  setStage(nextCase,'conversation')
  beginSession(nextCase)
  return navigate('session')
 }
 case 'cases':case 'advisor':case 'tracker':
  if(adviserAccount()&&key==='tracker')return
  if(c&&!c.khutbaAt&&c.stage!=='conversation')navigate(key)
  return
 case 'proceed':{
  if(c?.stage!=='decision')return
  if(c.decisions.a){c.decisions.b=true;setStage(c,'meet')}
  else c.decisions.a=true
  return show()
 }
 case 'met':if(c.stage==='meet')setStage(c,'record');return show()
 case 'record':if(model.screen==='advisor'){record(c);show()}return
 case 'stop':
  return popup(t('إنهاء التعارف؟','End this introduction?'),`<p>${t('السبب خاص. تتوقّف الترشيحات للطرفين سبعة أيام.','The reason stays private. Introductions pause for seven days for both sides.')}</p>
   <form data-form="closeCase"><label class="field">${t('سبب خاص','Private reason')}<select name="reason">
   <option value="personal">${t('أفضل عدم الإفصاح','Prefer not to say')}</option><option value="timing">${t('التوقيت','Timing')}</option><option value="priorities">${t('اختلاف الأولويات','Different priorities')}</option></select></label>
   ${submit(t('تأكيد الإنهاء','Confirm stop'),'door-open','danger')}</form>${link('close',t('إلغاء','Cancel'))}`)
 case 'closeCase':Matching.stop(db,p.id,data.reason,now());model.after=null;return navigate('cooling')
 case 'wait7':model.offset+=7*day;Matching.tick(db,now());return show()
 case 'anotherName':{
  const id=model.id,display=model.displayName,custom=model.customIdentity
  model=fresh();model.account=model.preview=model.id=id;model.displayName=display;model.customIdentity=custom
  model.route='known';return navigate('register')
 }
 case 'returnSet':model.route='find';model.saved=false;return navigate('matches')
 case 'after':model.after.done=false;return navigate('after')
 }
}
function dispatch(action,data){
 try{run(action,data)}catch(e){
  const messages={limit:t('يمكنك حفظ عشرة ترشيحات فقط.','Save up to ten introductions.'),review:t('يلزم مراجعة المستشارة.','An adviser review is required.'),refresh:t('استخدمت مجموعتي هذا الأسبوع.','You’ve used both refreshes this week.'),unavailable:t('الترشيح غير متاح.','This introduction is unavailable.')}
  if(!messages[e.message])throw e
  say(messages[e.message])
 }
}
function tick(){
 const p=me()
 if(['waiting','reply'].includes(model.screen)&&model.db.selections[model.pending].expiresAt<=now()){
  Matching.tick(model.db,now());model.expired=true
  sheet.close()
  navigate('declined')
 }
 if(p.state==='cooling'&&p.coolingUntil<=now()){Matching.tick(model.db,now());show()}
 if(model.screen==='session')After.tick(model.after)
 engagementTick()
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]')
 if(b&&!b.disabled){e.preventDefault();dispatch(b.dataset.act,{id:b.dataset.id})}
})
document.addEventListener('submit',e=>{
 e.preventDefault()
 dispatch(e.target.dataset.form,Object.fromEntries(new FormData(e.target)))
})
document.addEventListener('input',e=>{
 if(e.target.name==='custom')$('#count').textContent=e.target.value.length+' / 100'
 if(e.target.name==='first')model.first=e.target.value
})
document.addEventListener('change',e=>{
 if(e.target.name==='gender'&&!model.account)pickAccount(e.target.value)
 if(e.target.name==='rep'){
  me().familyRep=e.target.checked
  const preview=$('[data-screen="review"] details')
  preview.lastElementChild.outerHTML=publicDetails({...me(),answers:model.draft})
  storeState()
 }
})
setInterval(tick,1000)
