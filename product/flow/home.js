// Home is a four-scene presentation. Starting or resuming the demo is always one tap away.
const pageLabels=()=>[t('وِفاق','Wifaq'),t('الاختيار والتوافق','Selecting & matching'),t('الخِطبة','Engagement'),t('جرّب وِفاق','Try Wifaq')]
// Keep invited accounts separate from browsers that try the public demo.
const onlineDemo=/^https?:$/.test(location.protocol)
let showingInvited=onlineDemo
const progressKey='wifaq-demo-milestones-v1'
let milestone={}, totals=null, tallyBusy=false, countingFailed=false
try{milestone=JSON.parse(localStorage.getItem(progressKey))||{}}catch{}
function saveMilestone(){
 try{localStorage.setItem(progressKey,JSON.stringify(milestone))}catch{}
}
function impact(){
 const localTotals={registered:+!!milestone.register,completed:+!!milestone.complete}
 const figures=showingInvited?totals?.invited:onlineDemo?totals:localTotals
 const display=value=>Number.isSafeInteger(value)?new Intl.NumberFormat(t('ar-AE','en')).format(value):'—'
 const caption=!onlineDemo?t('تجربة محلية · هذا المتصفّح فقط','Offline demo · This browser only'):
 countingFailed?t('تعذّر التحديث','Unavailable'):!figures?t('تحديث…','Updating…'):t('مباشر','Live')
 return `<section class="impact" aria-label="${t('وِفاق بالأرقام','Wifaq in numbers')}">
 <div class="impactBar">
 <small class="${figures&&onlineDemo&&!countingFailed?'isLive':''}">${caption}</small>
 ${onlineDemo?`<div class="countGroups" role="group" aria-label="${t('مصدر الإحصاءات','Statistics source')}">
 <button type="button" data-counts="invited" aria-pressed="${showingInvited}">${t('الدعوات الخاصة','Private invitations')}</button>
 <button type="button" data-counts="demo" aria-pressed="${!showingInvited}">${t('التجربة','Demo')}</button></div>`:''}
 </div>
 <div class="totals${showingInvited?' onlineTotals':''}">
 ${showingInvited?`<div>${icon('clipboard-list',22)}<strong data-total="cases">${display(totals?.cases)}</strong><span>${t('الحالات الخاصة','Private cases')}</span></div>`:''}
 <div>${icon('users-round',22)}<strong data-total="registered">${display(figures?.registered)}</strong><span>${showingInvited?t('المسجّلون','Registered'):t('سجّلوا للتجربة','Demo sign-ups')}</span></div>
 <div>${icon('badge-check',22)}<strong data-total="completed">${display(figures?.completed)}</strong><span>${showingInvited?t('بلغوا الخطوة الأخيرة','Reached final step'):t('أكملوا التجربة','Demo finishes')}</span></div>
 </div>${surveyImpact(showingInvited)}</section>`
}
document.addEventListener('click',event=>{
 const tab=event.target.closest('.countGroups [data-counts]')
 if(!tab||!onlineDemo)return
 showingInvited=tab.dataset.counts==='invited'
 for(const option of tab.parentElement.children)option.setAttribute('aria-pressed',String(option===tab))
 paintTotals()
 syncCounts()
})
async function countsRequest(step){
 const controller=new AbortController()
 const opts={cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal}
 if(step)Object.assign(opts,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:milestone.id,step})})
 const timeout=setTimeout(()=>controller.abort(),8000)
 let data
 try{
  const response=await fetch('/api/counts',opts)
  if(!response.ok)throw Error('Unavailable')
  data=await response.json()
 }finally{clearTimeout(timeout)}
 const group=data.invited
 if(![data.cases,data.registered,data.completed,group?.registered,group?.completed].every(n=>Number.isSafeInteger(n)&&n>=0)||
    data.completed>data.registered||group.completed>group.registered||group.registered>2*data.cases||
    !validSurvey(group,true)||group.responses>group.completed)throw Error('Invalid response')
 totals=data
}
function paintTotals(){
 const el=$('.impact')
 if(!el)return
 const next=document.createElement('template')
 next.innerHTML=impact()
 const replacement=next.content.firstElementChild
 // A live update should not close the rating breakdown or move keyboard focus.
 for(const selector of ['.impactBar small','.totals','.surveyImpact']){
  const before=el.querySelector(selector),after=replacement.querySelector(selector)
  if(selector==='.surveyImpact'&&before.querySelector('details').open)after.querySelector('details').open=true
  if(before.isEqualNode(after))continue
  const focused=before.contains(document.activeElement)
  before.replaceWith(after)
  if(focused)after.querySelector('summary')?.focus({preventScroll:true})
 }
}
async function refreshCounts(){
 if(!onlineDemo||tallyBusy)return
 tallyBusy=true
 try{
  const pending=()=>milestone.register&&!milestone.registered||milestone.complete&&!milestone.completed
  if(!pending()&&model.screen==='start')await countsRequest()
  // Remember acknowledged writes. On interruption, replay a pending step with its original ID.
  for(const [step,ack] of [['register','registered'],['complete','completed']]){
   if(!milestone[step]||milestone[ack])continue
   await countsRequest(step)
   milestone[ack]=true
   saveMilestone()
  }
  countingFailed=false
 }catch{countingFailed=true}
 finally{
  tallyBusy=false
  paintTotals()
  if(model.screen==='start'){
   try{await surveyRequest()}catch{surveyFailed=true}
   paintTotals()
  }
 }
}
function countStep(step){
 if(model.presenting)return
 try{
  const stored=JSON.parse(localStorage.getItem(progressKey))
  if(stored?.id)milestone=stored
 }catch{}
 if(onlineDemo&&!milestone.id){
  if(!globalThis.crypto?.randomUUID)return
  milestone.id=crypto.randomUUID()
 }
 milestone.register=true
 milestone[step]=true
 saveMilestone()
 refreshCounts()
}
function syncCounts(){
 if(!document.hidden&&(model.screen==='start'&&sceneIndex===0||milestone.register&&!milestone.registered||milestone.complete&&!milestone.completed))refreshCounts()
}
setInterval(syncCounts,15000)
document.addEventListener('visibilitychange',syncCounts)
window.addEventListener('online',syncCounts)
window.addEventListener('storage',event=>{
 if(event.key!==progressKey)return
 try{milestone=JSON.parse(event.newValue)||{};syncCounts()}catch{}
})
const storyVisual=(asset,cls='')=>`<figure class="portico ${cls}"><img src="${art[asset]}" alt=""></figure>`
const storyHint=idx=>`<button class="explore" data-act="slide:${idx}"><svg viewBox="0 0 24 24" width="20" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v16m-6-6 6 6 6-6"/></svg>${t('مرّر لاستكشاف وِفاق','Scroll to explore')}</button>`
function chapter(n,title,body,visual,extra){
 return `<section class="scene scene-${n}" aria-labelledby="sceneTitle${n}">
 <div class="wrap sceneGrid">
 <div class="entry"><div class="eyebrow">${n===0?t('رحلتك مع وِفاق','Your journey with Wifaq'):n<3?t('المرحلة ','Phase ')+'0'+n+' · '+pageLabels()[n]:t('جرّب وِفاق','Try the demo')}</div>
 <${n?'h2':'h1'} id="sceneTitle${n}">${title}</${n?'h2':'h1'}>
 ${body?`<p>${body}</p>`:''}
 ${extra||''}</div>${visual}</div></section>`
}
function pathChoices(){
 const action=model.account?'route:':'choose:'
 return `<div class="paths">
 ${cta(action+(model.account?'find':'matching'),'search',t('أبحث عن شريك','I’m looking for a partner'),t('المرحلة الأولى · الاختيار والتوافق','Phase one · Selecting & matching'))}
 ${cta(action+'engagement','users-round',t('لدينا شريك ونريد التعارف أكثر','We have a partner and want to know each other better'),t('المرحلة الثانية · الخِطبة والجلسات','Phase two · Engagement & adviser sessions'))}
 </div>${link('processMap',t('خريطة الرحلتين','See both journeys'),'list')}
 <div class="quiet">${icon('shield-check',18)}${t('تجربة ببيانات خيالية','Prototype · Use fictional information')}</div>`
}
function start(){
 const resume=!!model.returnTo
 const scenes=[
  chapter(0,t('كلّ تفاهم <br><em>يبدأ بحوار</em>','Understanding <br><em>starts with a talk.</em>'),
   t('من اختيار شريك الحياة إلى الخِطبة، استبيان واحد يرافقكما.','One questionnaire, from choosing a partner to planning your life together.'),
   storyVisual('majlis'),impact()+link('processMap',t('خريطة الرحلتين','See both journeys'),'list')+storyHint(1)),
  chapter(1,t('من يناسبك؟','Who feels right for you?'),
    t('بعد الاختيار المتبادل، لكما جلسة اختيارية واحدة بموافقتكما وموافقة أحد الوالدين أو وليّ الأمر من كل أسرة.','Once you choose each other, you can have one optional call. You both need to agree, along with a parent or guardian on each side.'),
    storyVisual('heritage','sceneLandscape'),
    `<div class="chapterSteps">${[['clipboard-list',t('أولوياتك','Your priorities')],['settings-2',t('ترشيحات تناسبك','Personalised matches')],['users-round',t('اختيار متبادل','Mutual choice')]].map(([k,text])=>`<span>${icon(k,22)}${text}</span>`).join('')}</div>`),
  chapter(2,t('خطّطا معًا <br><em>لما بعد الخِطبة</em>','A shared plan<br><em>for married life.</em>'),
   t('تابعا جلسات مع المستشارة بمواضيع مشتركة وتقرير، بالاستبيان نفسه دون إعادته.','Continue with adviser sessions, shared discussion topics and a report, using the same submitted answers.'),
   storyVisual('contemporary','sceneCouple'),
   `<div class="quiet">${icon('lock-keyhole',18)}${t('تبقى إجاباتكما خاصة','Your answers stay private')}</div>`),
  chapter(3,resume?t('أكمل رحلتك','Pick up where you left off'):(!model.account&&!model.entry?t('اختر رحلتك','Choose your journey'):t('تسجيل الدخول إلى وِفاق','Sign in to Wifaq')),'',
   storyVisual('threshold','accountArt'),
   resume?`<div class="paths">${btn('resume',adviserAccount()?t('حالاتي','My cases'):t('متابعة رحلتي','Resume my journey'),'play')+btn('restart',t('بدء تجربة جديدة','Start a new demo'),'refresh-cw','secondary')}</div>`:model.entry?signin()+link('changeEntry',t('تغيير الرحلة','Change journey')):pathChoices())
 ]
 return `<div id="slides" tabindex="0" aria-label="${t('عرض وِفاق','Wifaq presentation')}">${scenes.join('')}</div>
 <div class="deckFoot"><div class="wrap deckRow"><div class="deckNow"><bdi id="slideCount"></bdi><span id="slideTitle"></span></div>
 <nav class="deckDots" aria-label="${t('شرائح العرض','Slides')}">${pageLabels().map((s,i)=>`<button data-act="slide:${i}" aria-label="${s}"><i></i></button>`).join('')}</nav>
 <div class="deckKeys">${mini('up',t('السابق','Previous'),back())+btn('down',t('التالي','Next'),next(),'primary trailing')}</div></div></div>`
}
let sceneIndex=0
function goSlide(n,instant=false){
 const view=$('#slides')
 if(!view)return
 const target=view.children[Math.max(0,Math.min(3,n))]
 view.scrollTo({top:target.offsetTop,behavior:instant||matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}
function prepareSlides(n){
 const view=$('#slides')
 let queued=false
 function update(){
  queued=false
  if(!view.isConnected)return
  const box=view.clientHeight
  let pos=0
  for(const [i,s] of [...view.children].entries()){
   const delta=s.offsetTop-view.scrollTop
   if(delta<=box*.48)pos=i
   const d=Math.max(0,Math.min(1,delta/box))
   const exit=Math.max(0,Math.min(1,(-delta-(s.offsetHeight-box))/box))
   s.style.setProperty('--shift',(d-exit).toFixed(3))
   s.style.setProperty('--fade',String(Math.max(0,1-1.35*Math.max(d,exit))))
  }
  if(sceneIndex!==pos||!$('#slideCount').textContent){
   const backToTotals=pos===0&&sceneIndex!==0
   sceneIndex=pos
   if(backToTotals)syncCounts()
   const shortcut=$('.bar [data-act="slide:3"]')
   if(shortcut)shortcut.hidden=pos===3
   $('#slideCount').textContent='0'+(pos+1)+' / 04'
   $('#slideTitle').textContent=pageLabels()[pos]
   document.querySelectorAll('.deckDots button').forEach((button,i)=>{
    if(i===pos)button.setAttribute('aria-current','step')
    else button.removeAttribute('aria-current')
    button.classList.toggle('past',i<pos)
   })
   $('[data-act="up"]').disabled=pos===0
   const forward=$('[data-act="down"]')
   forward.querySelector('span').textContent=pos===2?t('جرّب وِفاق','Try the demo'):pos===3?t('البداية','Top'):t('التالي','Next')
   forward.classList.toggle('toTop',pos===3)
   mountFeedback()
  }
 }
 const watch=()=>{if(!queued){queued=true;requestAnimationFrame(update)}}
 view.addEventListener('scroll',watch,{passive:true})
 // Treat one wheel gesture as one slide. Taller scenes keep native scrolling.
 let wheelSum=0,lastWheel=0,lockedUntil=0
 view.addEventListener('wheel',event=>{
  if(event.ctrlKey||event.metaKey||Math.abs(event.deltaX)>=Math.abs(event.deltaY))return
  if(view.children[sceneIndex].offsetHeight>view.clientHeight+1)return
  event.preventDefault()
  const time=performance.now()
  const delta=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?view.clientHeight:1)
  const pause=time-lastWheel
  lastWheel=time
  if(time<lockedUntil){
   if(pause<100)lockedUntil=Math.max(lockedUntil,time+120)
   return
  }
  if(pause>160||wheelSum*delta<0)wheelSum=0
  wheelSum+=delta
  if(Math.abs(wheelSum)<32)return
  goSlide(sceneIndex+Math.sign(wheelSum))
  wheelSum=0
  lockedUntil=time+(matchMedia('(prefers-reduced-motion: reduce)').matches?140:550)
 },{passive:false})
 document.fonts.ready.then(()=>{if(view.isConnected)watch()})
 goSlide(n,true)
 update()
}
window.addEventListener('resize',()=>{if($('#slides'))goSlide(sceneIndex,true)})
document.addEventListener('keydown',e=>{
 if(model.screen!=='start'||sheet.open||document.querySelector('dialog[open]')||e.metaKey||e.ctrlKey||e.altKey)return
 const forwards=t('ArrowLeft','ArrowRight'),backwards=t('ArrowRight','ArrowLeft')
 const where={Home:0,End:3,PageDown:sceneIndex+1,PageUp:sceneIndex-1,[forwards]:sceneIndex+1,[backwards]:sceneIndex-1}
 const view=$('#slides')
 if(view.children[sceneIndex].offsetHeight<=view.clientHeight+1){
  where.ArrowDown=sceneIndex+1
  where.ArrowUp=sceneIndex-1
 }
 if(Object.hasOwn(where,e.key)){e.preventDefault();goSlide(where[e.key])}
})
