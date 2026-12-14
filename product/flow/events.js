function steps(){
 return [t('التسجيل','Registration'),t('الاستبيان','Questionnaire'),t('الأولويات','Priorities'),t('التعارف','Introduction'),t('اللقاءات','Sessions'),t('بعد الخِطبة','After engagement')]
}
const group=()=>({
 register:0,intro:1,question:1,priorities:2,review:2,matches:3,named:3,waiting:3,reply:3,declined:3,
 tracker:4,cases:4,advisor:4,call:4,cooling:4,after:5,finish:5
})[model.screen]
function rail(){
 const n=group()
 return `<aside class="rail"><h2>${t('رحلتك مع وِفاق','Your journey')}</h2><ol>${steps().map((title,i)=>`<li ${i===n?'aria-current="step"':i<n?'class="done"':''}><span>${i<n?icon('check',16):i+1}</span><b>${title}</b></li>`).join('')}</ol></aside>`
}
const staff=()=>['advisor','cases'].includes(model.screen)
function side(){
 const c=current()
 const action=staff()?link('tracker',t('عرض المشارك','Participant view'),'user-round'):model.screen==='tracker'?btn('cases',t('لوحة المستشارة','Adviser console'),'headset','secondary'):
 model.screen==='question'&&!model.editing?link('fill',t('أكمل بأمثلة','Fill remaining'),'sparkles'):''
 const photo=staff()?'support':group()===5?'majlis':group()===4?'support':group()===3?'premium':'heritage'
 return `<aside class="side"><img src="${art[photo]}" alt="">
 <strong>${staff()?t('نورة','Noura'):model.screen==='reply'?t('الطرف الآخر','Other participant'):local(demoName(me()))}</strong>
 <small>${staff()?t('المستشارة الأسرية','Family adviser'):sample()}${c?' · '+c.id:''}</small>
 ${action}
 ${link('privacy',t('الخصوصية','Privacy'),'shield-check')}</aside>`
}
function render(){
 switch(model.screen){
  case 'register':return registration()
  case 'intro':return intro()
  case 'question':return questionView()
  case 'priorities':return priorities()
  case 'review':return review()
  case 'matches':return matches()
  case 'named':return named()
  case 'waiting':case 'reply':return waiting()
  case 'tracker':return tracker()
  case 'cases':return caseList()
  case 'advisor':return Advisor.render(current(),envFor(current()))+goBack('tracker',t('العودة إلى المشارك','Back to participant'))
  case 'call':return callView()
  case 'cooling':case 'declined':return resolution()
  case 'after':return After.render(model.after)
  case 'finish':return `<img class="inset" src="${art.majlis}" alt="">${chip(t('اكتملت التجربة','Demo complete'),'circle-check','sage')}
   ${heading(t('قرار الزواج لكما','The choice is yours'),t('شكرًا لتجربة وِفاق','Thank you for exploring Wifaq.'))}
   ${btn('reset',t('تجربة المسار الآخر','Try the other path'),'refresh-cw')}${model.after?.closed?'':goBack('after',t('العودة إلى خطّتي','Back to my plan'))}`
 }
}
function header(){
 return `<div class="wrap bar"><button class="logo" data-act="${model.screen==='start'?'how':'menu'}"><img alt="" width="44" height="39" src="${art.logo}">${t('وِفــاق','Wifaq')}</button>
 <div class="actions">${model.screen==='start'?link('how',t('كيف يعمل وِفاق؟','How it works')):btn('menu',t('التجربة','Demo'),'settings-2','link')}
 ${btn('lang',t('English','العربية'),'globe','link language',`lang="${t('en','ar')}"`)}</div></div>`
}
function show(keep=false){
 ui.lang=model.lang
 document.documentElement.lang=ui.lang
 document.documentElement.dir=t('rtl','ltr')
 document.title=t('وِفاق · رحلة الزواج','Wifaq · Marriage journey')
 $('.skip').textContent=t('انتقل إلى المحتوى','Skip to content')
 $('#top').innerHTML=header()
 const main=$('#main')
 main.innerHTML=model.screen==='start'?start():`<div class="wrap workspace"><div class="layout">${rail()}<section class="panel" data-screen="${model.screen}">${render()}</section>${side()}</div></div>`
 mountFeedback()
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
 model.saved=false
 navigate(known()?'named':'matches')
}
function run(action,data={}){
 if(action==='close')return sheet.close()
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
 if(action.startsWith('after-')&&model.screen==='after'){
  After.handle(action,data,model.after)
  if(model.after.done)return navigate('finish')
  return show()
 }
 if(action.startsWith('adv-')&&model.screen==='advisor'){
  const c=current()
  const result=Advisor.handle(c,envFor(c),action,data)
  if(result)return navigate(result)
  show(true)
  $('.stack[role=status]')?.scrollIntoView({block:'center'})
  return
 }
 const [key,arg,val]=action.split(':')
 const p=me(),c=current(),db=model.db
 if(sheet.open)sheet.close()
 switch(key){
 case 'how':
  return popup(t('رحلتك مع وِفاق','Your journey with Wifaq'),
   `<div class="stack">${[t('اختر شخصًا في بالك أو اطلب ترشيحات.','Choose someone you know or ask for introductions.'),t('أجب عن استبيان واحد وحدّد أولوياتك.','Complete one questionnaire and set your priorities.'),t('بعد موافقة الطرفين، تبدأ اللقاءات بإشراف المستشارة الأسرية.','When both agree, an adviser guides private and joint conversations.'),t('تلتقي الأسرتان. بعد الخِطبة تستمرّان بالحوار دون تكرار الأسئلة.','The families meet. After engagement, continue together without repeating questions.')].map((x,i)=>`<div class="line"><span><b>${i+1}</b>${x}</span></div>`).join('')}</div>
   ${btn('close',t('فهمت','Got it'),'check')}`)
 case 'privacy':
  return popup(t('الخصوصية في التجربة','Privacy in this demo'),`<p>${t('استخدم أمثلة خيالية فقط. تبديل الأدوار متاح للتجربة ولا توجد حسابات حقيقية. تُحفظ اختياراتك في جلسة هذا التبويب متى أمكن حتى تصفير التجربة.','Use fictional details only. Role switching is simulated without real accounts. This tab keeps your choices for the session when available. Reset to clear them.')}</p>
  <p>${privacy()} ${t('لا نعرض الإجابات المكتوبة أو الصحية في الترشيحات. يظهر العمر والإمارة ونبذة مختصرة عن البيانات العامة.','Introductions show age, emirate and a short public profile. Written answers and health details stay out of it.')}</p>
  ${note(t('لا تُرسل دعوات أو إجابات. المكالمات والملخّصات محاكاة. عند إرسال ملاحظة عبر الموقع، يتلقّى فريق وِفاق نصّها واسم الصفحة واللغة.','Calls and summaries are simulated. No invitations or questionnaire answers are sent. If you send feedback online, Wifaq receives your note, page name and language.'),'shield-check','sage')}`)
 case 'menu':
  return popup(t('تجربة وِفاق','Wifaq demo'),`<p>${t('بيانات خيالية على هذا الجهاز فقط','Fictional data on this device only')}</p>
  ${model.screen==='tracker'?btn('cases',t('لوحة المستشارة','Adviser console'),'headset','secondary'):''}
  ${link('how',t('كيف يعمل وِفاق؟','How it works'),'circle-help')+link('privacy',t('الخصوصية','Privacy'),'shield-check')+btn('reset',t('مسح التجربة والبدء من جديد','Clear demo and start over'),'refresh-cw','secondary')}`)
 case 'reset':model=fresh();return show()
 case 'route':model.route=arg;return navigate('register')
 case 'register':
  if(known()&&!(data.first??model.first).trim())return say(t('أدخل اسمًا أولًا خياليًا.','Enter a fictional first name.'))
  if(data.identity){
   model.first=(data.first||'').trim().slice(0,32)
   return navigate('intro')
  }
  return navigate('register')
 case 'start':return navigate('start')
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
 case 'customSave':return data.custom?.trim()?write({other:data.custom.trim().slice(0,100)}):say(t('اكتب إجابتك أولًا.','Write an answer first.'))
 case 'pick':{
   const q=qs(),i=Number(arg)
   if(!q.multi_select)return write(i)
   const selected=new Set(model.draft[q.id]||[])
   if(selected.has(i))selected.delete(i)
   else if(selected.size===3&&q.multi_select==='max_3')return say(t('اختر ثلاثة اهتمامات كحد أقصى.','Choose up to three interests.'))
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
  setStage(nextCase,'round1')
  return navigate('tracker')
 }
 case 'cases':case 'advisor':case 'tracker':if(c&&!c.khutbaAt)navigate(key);return
 case 'join':
  model.call={id:c.stage==='round2'?'joint':c.sessions.length?'b':'a',start:Date.now()}
  return navigate('call')
 case 'end':{
  const session=model.call
  c.sessions.push({id:session.id,completedAt:now(),duration:Math.floor((Date.now()-session.start)/1000)})
  if(session.id==='b')setStage(c,'decision1')
  if(session.id==='joint')setStage(c,'decision2')
  model.call=null
  return navigate('tracker')
 }
 case 'proceed':{
  const round=which(c)
  if(!c.recommendations[round])return
  const d=c.decisions[round]??={}
  if(d.a){d.b=true;setStage(c,round===1?'round2':'meet')}
  else d.a=true
  return show()
 }
 case 'met':if(c.stage==='meet')setStage(c,'record');return show()
 case 'record':if(model.screen==='advisor'){record(c);show()}return
 case 'stop':
  return popup(t('إنهاء التعارف؟','End this introduction?'),`<p>${t('السبب خاص. تتوقّف الترشيحات للطرفين سبعة أيام.','The reason stays private. Introductions pause for seven days for both sides.')}</p>
   <form data-form="closeCase"><label class="field">${t('سبب خاص','Private reason')}<select name="reason">
   <option value="personal">${t('أفضل عدم الإفصاح','Prefer not to say')}</option><option value="timing">${t('التوقيت','Timing')}</option><option value="priorities">${t('اختلاف الأولويات','Different priorities')}</option></select></label>
   ${submit(t('تأكيد الإنهاء','Confirm stop'),'door-open','danger')}</form>${link('close',t('إلغاء','Cancel'))}`)
 case 'closeCase':Matching.stop(db,p.id,data.reason,now());model.call=null;return navigate('cooling')
 case 'wait7':model.offset+=7*day;Matching.tick(db,now());return show()
 case 'anotherName':model=fresh();model.route='known';return navigate('register')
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
 if($('#timer')&&model.call)$('#timer').textContent=timeLabel()
 if(model.screen==='after')After.tick(model.after)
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
 if(e.target.name==='identity'){
  model.id=e.target.value
  model.draft={};model.priorities={}
  show(true)
 }
 if(e.target.name==='rep'){
  me().familyRep=e.target.checked
  const preview=$('[data-screen="review"] details')
  preview.lastElementChild.outerHTML=publicDetails({...me(),answers:model.draft})
  storeState()
 }
})
setInterval(tick,1000)
