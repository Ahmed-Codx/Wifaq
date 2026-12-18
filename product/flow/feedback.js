// Always use a fixed page identifier. Headings, DOM content and form fields can
// include private information and must never be used to identify the screen.
function feedbackContext(){
  const screen=model.screen
  if(screen==='question'){
    const id=qs()?.id
    if(/^q\d{1,4}$/.test(id))return ['question-'+id,t('الاستبيان','Questionnaire')+' · '+id.toUpperCase()]
  }
  if(screen==='matches'&&model.saved)return ['saved',t('الترشيحات المحفوظة','Saved introductions')]
  if(screen==='start'&&sceneIndex===3&&!model.account)return ['signin',t('تسجيل الدخول','Sign in')]
  if(screen==='start')return ['home-'+sceneIndex,pageLabels()[sceneIndex]]
  if(screen==='tracker'||screen==='advisor'){
    const stage=current()?.stage
    if(['decision','meet','record'].includes(stage))
      return [screen+'-'+stage,(screen==='advisor'?t('المستشارة · ','Adviser · '):'')+stageNames()[stage]]
  }
  if(screen==='session'||screen==='after'){
    const s=model.after
    const pages={
      closed:t('انتهاء البرنامج','Programme closure'),topic:t('دليل الحوار','Topic guide'),
      leave:t('مغادرة المكالمة','Leaving the call'),follow:t('الدعم الفردي','Private support'),
      requested:t('تأكيد طلب الدعم','Support confirmation'),withdraw:t('الانسحاب','Withdrawal'),
      report:t('تقرير المستشارة','Facilitator report'),call:t('الحوار الموجّه','Guided call'),
      consent:t('موافقات الجلسة','Session approvals'),
      booking:t('حجز موعد','Booking'),appointment:t('تأكيد الموعد','Confirmed appointment'),
      learning:t('خطّة الخِطبة','Engagement plan')
    }
    const page=s.closed?'closed':s.overlay||(
      s.inCall?'call':s.skipped||s.sessionsCompleted?'learning':!s.consent?'consent':s.booking?'appointment':'booking')
    if(Object.hasOwn(pages,page))return [screen+'-'+page,pages[page]]
  }
  const names={
    'partner-intake':t('استبيان الطرف الآخر','Partner intake'),engagement:t('جلسات الخِطبة','Engagement sessions'),'engagement-advisor':t('المستشارة · الخِطبة','Adviser · Engagement'),paths:t('بداية الرحلة','Choose a path'),register:t('الاسم الأول','First name'),
    intro:t('بداية الاستبيان','Questionnaire introduction'),priorities:t('الأولويات','Priorities'),
    review:t('مراجعة الإجابات','Review answers'),matches:t('الترشيحات','Introductions'),
    named:t('طلب تعارف','Introduction request'),waiting:t('انتظار الرد','Waiting for a reply'),
    reply:t('الرد على الطلب','Respond to an introduction'),declined:t('نتيجة الطلب','Request outcome'),
    cases:t('قائمة الحالات','Case list'),cooling:t('فترة الانتظار','Cooling period'),
    finish:t('نهاية التجربة','Demo completion')
  }
  return Object.hasOwn(names,screen)?[screen,names[screen]]:['journey',t('الرحلة','Journey')]
}

function mountFeedback(){
  if(mountFeedback.update)return mountFeedback.update()
  const online=/^https?:$/.test(location.protocol)
  const trigger=document.createElement('button')
  trigger.id='feedback-open'
  trigger.type='button'
  trigger.setAttribute('aria-controls','feedback-box')
  trigger.setAttribute('aria-haspopup','dialog')
  trigger.innerHTML=icon('message-circle',23)
  const box=document.createElement('dialog')
  box.id='feedback-box'
  box.setAttribute('aria-labelledby','feedback-title')
  document.body.append(trigger,box)
  const drafts=new Map()
  let session,page,lang,label,draft
  const find=id=>box.querySelector('#feedback-'+id)
  const empty=()=>({text:'',sending:false,sent:false,error:'',copy:''})

  function update(){
    const [key,title]=feedbackContext()
    if(session!==model){
      // A reset clears the preview's unsent drafts as well.
      session=model
      drafts.clear()
      page=null
    }
    if(page===key&&lang===ui.lang)return
    if(box.open)box.close()
    page=key
    label=title
    lang=ui.lang
    draft=drafts.get(page)||empty()
    drafts.set(page,draft)
    trigger.title=t('ملاحظاتك على هذه الصفحة','Feedback on this page')
    trigger.setAttribute('aria-label',trigger.title)
    trigger.setAttribute('aria-expanded','false')
    box.replaceChildren()
  }
  function sync(){
    const message=draft.text.trim()
    const send=find('send')
    if(send){
      send.disabled=!message||draft.sending
      send.textContent=draft.sending?t('جارٍ الإرسال…','Sending…'):t('إرسال الملاحظة','Send feedback')
    }
    find('text').readOnly=draft.sending
    find('count').textContent=draft.text.length+' / 600'
    find('copy').hidden=online&&!draft.error
    find('copy').disabled=!message||draft.sending
    find('status').textContent=draft.copy||({
      limited:t('بلغت حدّ الإرسال. حاول لاحقًا أو انسخ ملاحظتك.','You’ve reached the sending limit. Try later or copy your feedback.'),
      failed:t('تعذّر تأكيد الإرسال. يمكنك نسخ ملاحظتك أو المحاولة لاحقًا.','Delivery couldn’t be confirmed. Copy your note or try again later.')
    })[draft.error]||''
  }
  function paint(){
    box.innerHTML=`<div class="feedback-top">
      ${icon('message-circle',22)}
      <div><h2 id="feedback-title">${t('ملاحظاتك لوِفاق','Feedback for Wifaq')}</h2>
        <small>${t('حول','About')} · ${escape(label)}</small></div>
      <button type="button" class="mini" id="feedback-close" aria-label="${t('إغلاق','Close')}">${icon('x')}</button>
    </div>
    ${draft.sent?`<div class="feedback-compose">
      <p class="feedback-bubble" role="status">${t('شكرًا لك. وصلت ملاحظتك إلى فريق وِفاق.','Thank you. Your feedback was sent to the Wifaq team.')}</p>
      <button id="feedback-done" class="btn primary" type="button">${t('تم','Done')}</button>
    </div>`:`<form id="feedback-form" class="feedback-compose" autocomplete="off">
      <label class="feedback-bubble" for="feedback-text">${t('ما الذي أعجبك في هذه الصفحة؟ وما الذي يمكن تحسينه؟','What worked well on this page? What would you change?')}</label>
      <small id="feedback-hint">${online?t('تُرسل ملاحظتك إلى فريق وِفاق مع اسم هذه الصفحة. تجنّب ذكر بياناتك الشخصية وإجاباتك.','Sent to the Wifaq team with this page name. Leave out personal details and answers.'):t('هذه نسخة محلية. يمكنك نسخ ملاحظتك مع اسم الصفحة ومشاركتها بنفسك. تجنّب بياناتك الشخصية وإجاباتك.','Offline preview. Copy your note with the page name to share it yourself. Leave out personal details and answers.')}</small>
      <textarea id="feedback-text" rows="3" maxlength="600" required dir="auto" aria-describedby="feedback-hint"
        placeholder="${t('اكتب ملاحظتك هنا…','Write your feedback…')}"></textarea>
      <small id="feedback-count" dir="ltr"></small>
      <small id="feedback-status" role="status" aria-live="polite"></small>
      <textarea id="feedback-manual" readonly hidden dir="auto" aria-label="${t('النص المراد نسخه','Text to copy')}"></textarea>
      <div class="feedback-actions">
        <button id="feedback-copy" type="button" class="btn ${online?'secondary':'primary'}">${t('نسخ الملاحظة','Copy feedback')}</button>
        ${online?'<button id="feedback-send" type="submit" class="btn primary"></button>':''}
      </div>
    </form>`}`
    if(!draft.sent){
      find('text').value=draft.text
      sync()
    }
  }
  const focusComposer=()=>find('done')||find('text')
  function fitKeyboard(){
    if(!box.open||!window.visualViewport)return
    const v=window.visualViewport
    box.style.setProperty('--fb-height',v.height+'px')
    box.style.setProperty('--fb-shift',Math.max(0,window.innerHeight-v.height-v.offsetTop)+'px')
  }
  trigger.addEventListener('click',()=>{
    update()
    if(box.open)return
    if(draft.sent)Object.assign(draft,empty())
    paint()
    box.showModal()
    fitKeyboard()
    trigger.setAttribute('aria-expanded','true')
    focusComposer().focus({preventScroll:true})
  })
  window.visualViewport?.addEventListener('resize',fitKeyboard)
  window.visualViewport?.addEventListener('scroll',fitKeyboard)
  box.addEventListener('close',()=>trigger.setAttribute('aria-expanded','false'))
  box.addEventListener('click',async e=>{
    e.stopPropagation()
    if(e.target===box){
      const {top,left,bottom,right}=box.getBoundingClientRect()
      if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)box.close()
    }
    if(e.target.closest('#feedback-close,#feedback-done'))return box.close()
    if(!e.target.closest('#feedback-copy')||!draft.text.trim())return
    const here=draft, text='Wifaq · '+label+' ['+page+']\n'+draft.text.trim()
    try{
      await navigator.clipboard.writeText(text)
      here.copy=t('تم النسخ. لم نُرسل الملاحظة.','Copied. No message was sent.')
    }catch{
      if(here!==draft||!box.open)return
      const manual=find('manual')
      manual.hidden=false
      manual.value=text
      manual.focus()
      manual.select()
      here.copy=t('انسخ النص المحدّد لمشاركته.','Copy the selected text to share it.')
    }
    if(here===draft&&box.open)sync()
  })
  box.addEventListener('input',e=>{
    e.stopPropagation()
    if(e.target!==find('text'))return
    draft.text=e.target.value
    draft.copy=''
    find('manual').hidden=true
    sync()
  })
  box.addEventListener('submit',async e=>{
    e.preventDefault()
    e.stopPropagation()
    const message=draft.text.trim()
    if(!online||draft.sending||!message||message.length>600)return
    const here=draft
    Object.assign(here,{sending:true,error:'',copy:''})
    find('manual').hidden=true
    sync()
    const controller=new AbortController()
    const timer=setTimeout(()=>controller.abort(),10000)
    try{
      const response=await fetch('/api/feedback',{
        method:'POST',mode:'same-origin',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
        headers:{'Content-Type':'application/json'},signal:controller.signal,
        body:JSON.stringify({screen:page,lang,message})
      })
      if(response.status===201&&(await response.json()).ok===true){
        here.sent=true
        here.text=''
      }else here.error=response.status===429?'limited':'failed'
    }catch{here.error='failed'}
    finally{
      clearTimeout(timer)
      here.sending=false
      if(draft===here&&box.open){
        if(here.sent){paint();find('done').focus()}
        else sync()
      }
    }
  })
  mountFeedback.update=update
  update()
}
