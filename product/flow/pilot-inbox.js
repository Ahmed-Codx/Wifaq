// Adviser case list. The server determines the role, assignments and visible events.
const inbox={timer:null,polling:false,toast:null,alerts:null,team:[],rows:[],version:0,notify:false,systemAlert:null}

function inboxStage(stage){
 return ({
  invited:t('Invitations','الدعوات'),
  questionnaire:t('Questionnaire','الاستبيان'),
  consent:t('Awaiting consent','بانتظار الموافقات'),
  ready:t('Ready for a session','جاهزان للجلسة'),
  session:t('In session','الجلسة نشطة'),
  review:t('Adviser review','مراجعة المستشار'),
  report:t('Report issued','صدر التقرير'),
  complete:t('Complete','مكتملة')
 })[stage]||t('Preparing','قيد التحضير')
}

function inboxEvent(kind){
 return ({
  chemistry_published:t('Chemistry report shared','نُشر تقرير التقارب'),
  chemistry_hidden:t('Chemistry report hidden','أُخفي تقرير التقارب'),
  assigned:t('Case assigned','إسناد الحالة'),
  joined:t('A participant joined','انضم أحد الطرفين'),
  submitted:t('Questionnaire submitted','أُرسل استبيان'),
  ready:t('Both participants are ready','الطرفان جاهزان للجلسة'),
  consent:t('Consent updated','تغيّرت حالة الموافقة'),
  withdrawn:t('Session stopped by a participant','أوقف أحد الطرفين الجلسة'),
  started:t('Session started','بدأت الجلسة'),
  ended:t('Session ended','انتهت الجلسة'),
  feedback:t('Feedback received','ورد تقييم'),
  complete:t('Case complete','اكتملت الحالة'),
  report:t('Report issued','صدر التقرير'),
  opened:t('Case opened','فُتحت الحالة'),
  revoked:t('Adviser access revoked','أُلغي وصول المستشار')
 })[kind]||t('Case updated','تحديث الحالة')
}

function inboxTime(seconds){
 return new Date(Number(seconds)*1000).toLocaleString(lang==='ar'?'ar-AE':'en-GB',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})
}

function inboxSummary(c){
 const people=c.members||[]
 const count=key=>people.filter(m=>m[key]).length
 const details={
  invited:t(`${count('name')} of 2 joined`,`انضم ${count('name')} من ٢`),
  questionnaire:t(`${count('submitted')} of 2 submitted`,`أرسل ${count('submitted')} من ٢ الاستبيان`),
  consent:t(`Consent ${count('consent')}/2 · Parent approval declared ${count('guardian')}/2`,`الموافقة ${count('consent')}/٢ · إقرار موافقة ولي الأمر ${count('guardian')}/٢`),
  ready:t('All approvals recorded','سُجّلت جميع الموافقات'),
  session:t('Conversation in progress','الحوار جارٍ'),
  review:t('Plan another session or issue a report','حدّد جلسة أخرى أو أصدر التقرير'),
  report:t('Awaiting feedback','بانتظار التقييم'),
  complete:t('Feedback received','ورد التقييم')
 }
 const names=people.map((m,i)=>{
  const label=m.name||t(`Participant ${i+1}`,`المشارك ${i+1}`)
  const progress=m.submitted?t('Submitted','تم الإرسال'):m.started?t('In progress','قيد الإجابة'):t('Not started','لم يبدأ بعد')
  return `<bdi>${e(label)}</bdi>${c.stage==='questionnaire'&&progress?` <small>${progress}</small>`:''}`
 }).join(' · ')
 const chemistry=Number.isFinite(c.chemistryPercent)
  ?`${t('Chemistry','التقارب')} <bdi dir="ltr">${c.chemistryPercent}%</bdi>`
  :people.length===2&&people.every(m=>m.submitted)
   ?t('No comparable choices','لا توجد اختيارات قابلة للمقارنة')
   :t('Chemistry pending','بانتظار نتيجة التقارب')
 return `<span class="inboxCaseTitle"><b><bdi>${e(c.label)}</bdi></b><span class="inboxStage" data-stage="${e(c.stage)}">${inboxStage(c.stage)}</span></span>
  <span class="inboxPeople"><span class="inboxNames">${names}</span>
   ${c.assignedToMe?`<span class="inboxChemistry">${chemistry}</span>`:''}
  </span>
  <span class="inboxNext">${c.assignedToMe||c.stage!=='review'?details[c.stage]||'':t('Session ended','انتهت الجلسة')}${c.assignedToMe?`<strong>${t('Open case →','فتح الحالة ←')}</strong>`:''}</span>`
}

function inboxAssignment(c,accepted){
 const id=e(c.id)
 const assigned=accepted.find(a=>a.id===c.adviserId)
 return `<div class="inboxTools">
  ${assigned?`<small class="inboxCurrent">${t('Assigned to','مسندة إلى')} <bdi dir="ltr">${e(assigned.email)}</bdi></small>`:''}
  ${accepted.length?`<form data-form="assign">
   <input type="hidden" name="caseId" value="${id}">
   <label><span>${t('Adviser','المستشار')}</span><select name="adviserId" aria-label="${t('Adviser for','مستشار الحالة')} ${e(c.label)}">
    <option value="">${t('You','أنت')}</option>
    ${accepted.map(a=>`<option value="${e(a.id)}" ${a.id===c.adviserId?'selected':''}>${e(a.email)}</option>`).join('')}
   </select></label><button class="secondary" disabled>${t('Assign','إسناد')}</button>
  </form>`:`<small>${t('Assigned to you','مسندة إليك')}</small>`}
  <button class="secondary inboxLink" data-action="audit:${id}" aria-expanded="false">${t('Activity log','سجل النشاط')}</button>
 </div><div class="inboxAudit" hidden></div>`
}

function inboxAssignDraft(form){
 const current=inbox.rows.find(c=>c.id===form.elements.caseId.value)
 form.querySelector('button').disabled=(current?.adviserId||'')===form.elements.adviserId.value
}
document.addEventListener('change',event=>{
 const form=event.target.closest('[data-form=assign]')
 if(form)inboxAssignDraft(form)
})

function inboxCards(rows,team){
 const root=$('#inboxList')
 if(!root)return
 const previous=inbox.rows
 inbox.rows=rows
 inbox.team=team
 const accepted=team.filter(a=>a.accepted)
 // Replace controls only when their available choices or access change.
 const keys=JSON.stringify([rows.map(c=>[c.id,c.assignedToMe,c.adviserId]),accepted])
 if(inbox.keys!==keys){
  const selected=new Map(Array.from(root.querySelectorAll('[data-form=assign]'),f=>[f.elements.caseId.value,{value:f.elements.adviserId.value,focused:f.elements.adviserId.matches(':focus')}]))
  root.innerHTML=rows.map(c=>{
   const tag=c.assignedToMe?'button':'div'
   return `<article class="inboxCase" data-case-id="${e(c.id)}">
    <${tag} class="inboxSummary" ${c.assignedToMe?`data-action="case:${e(c.id)}"`:''}></${tag}>
    ${auth.isOwner?inboxAssignment(c,accepted):''}
   </article>`
  }).join('')||`<div class="inboxEmpty"><h2>${t('No couples yet','لا توجد حالات بعد')}</h2><p>${auth.isOwner?t('Create a case to get two private invitations.','أنشئ حالة للحصول على دعوتين خاصتين.'):t('Cases will appear here when the owner assigns them to you.','ستظهر الحالات هنا عندما يسندها إليك المالك.')}</p></div>`
  inbox.keys=keys
  for(const f of root.querySelectorAll('[data-form=assign]')){
   const id=f.elements.caseId.value,draft=selected.get(id)
   if(draft&&previous.find(c=>c.id===id)?.adviserId===rows.find(c=>c.id===id)?.adviserId&&[...f.elements.adviserId.options].some(o=>o.value===draft.value)){
    f.elements.adviserId.value=draft.value
    inboxAssignDraft(f)
    if(draft.focused)f.elements.adviserId.focus({preventScroll:true})
   }
  }
 }
 root.querySelectorAll('.inboxSummary').forEach((el,i)=>{
  const html=inboxSummary(rows[i])
  if(el._summary!==html){el.innerHTML=html;el._summary=html}
 })
 if(auth.isOwner&&inbox.teamKey!==JSON.stringify(team)){
  inbox.teamKey=JSON.stringify(team)
  $('#inboxTeam').innerHTML=team.map(a=>`<div class="inboxAdviser">
    <div><bdi dir="ltr">${e(a.email)}</bdi><small>${a.accepted?t('Accepted','تم القبول'):t('Awaiting acceptance','بانتظار القبول')}</small></div>
    <button class="secondary inboxLink" data-action="revoke-adviser:${e(a.id)}">${a.accepted?t('Revoke','إلغاء الصلاحية'):t('Cancel','إلغاء')}</button>
   </div>`).join('')
  $('#adviserShare').hidden=!team.some(a=>!a.accepted)
 }
}

function inboxOwnerPanel(){
 return `<aside class="inboxOwner" id="inboxOwner">
  <form data-form="create" class="card">
   <h2>${t('New couple','حالة جديدة')}</h2>
   <label>${t('Case label · use a nickname','اسم الحالة · استخدم اسمًا مستعارًا')}<input name="label" maxlength="40" required placeholder="${t('Couple A','الحالة أ')}"></label>
   <button>${t('Create a couple’s case','إنشاء حالة للزوجين')}</button>
  </form>
  <section id="inboxAccess">
   <h2>${t('Adviser access','صلاحيات المستشارين')}</h2>
   <p>${t('Invite an adviser. Once they accept, assign a couple from the case list. They can only open their own cases.','ادعُ مستشارًا ثم أسند إليه حالة من القائمة بعد قبوله. يمكنه فتح الحالات المسندة إليه فقط.')}</p>
   <form data-form="adviser">
    <label>${t('Their ChatGPT email','بريد حساب المستشار في ChatGPT')}<input type="email" dir="ltr" name="email" maxlength="254" required autocomplete="off" spellcheck="false" placeholder="name@example.com"></label>
    <button class="secondary">${t('Invite adviser','دعوة مستشار')}</button>
   </form>
   <div id="adviserShare" hidden>
    <p>${t('No email is sent. Share this link privately and ask them to sign in with the invited account.','لن تُرسل رسالة بريدية. شارك هذا الرابط على انفراد واطلب من المستشار الدخول بالحساب المدعو.')}</p>
    <a dir="ltr" href="/adviser">${e(location.origin)}/adviser</a>
    <button class="secondary" data-action="copy-adviser">${t('Copy sign-in link','نسخ رابط الدخول')}</button>
   </div>
   <div id="inboxTeam"></div>
  </section>
 </aside>`
}

async function readInboxCases(){
 const [r,team]=await Promise.all([api('/cases'),auth.isOwner?api('/advisers'):{advisers:[]}])
 return [r.cases,team.advisers]
}

async function cases(){
 const rev=++revision
 resetDesk()
 view='cases'
 caseId=''
 data=null
 const [rows,team]=await readInboxCases()
 if(rev!==revision||auth.role!=='adviser')return
 const title=auth.isOwner?t('Your couples','حالاتك'):t('Assigned couples','الحالات المسندة إليك')
 const eyebrow=auth.isOwner?t('Family adviser · Owner','المستشار الأسري · المالك'):t('Family adviser','المستشار الأسري')
 shell(`<div class="inboxHeading"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1></div>
  ${auth.isOwner?`<div class="inboxJumps"><a href="#inboxOwner">${t('New couple','حالة جديدة')}</a><a href="#inboxAccess">${t('Adviser access','صلاحيات المستشارين')}</a></div>`:''}</div>
  ${auth.isOwner&&invites?invitationCard():''}
  <div class="inboxGrid ${auth.isOwner?'hasOwner':''}"><div id="inboxList"></div>${auth.isOwner?inboxOwnerPanel():''}</div>${notice()}`)
 inbox.keys=inbox.teamKey=null
 inboxCards(rows,team)
}


function inboxToast(message){
 const live=$('#inboxToast')
 if(!live)return
 clearTimeout(inbox.toast)
 live.textContent=message
 inbox.toast=setTimeout(()=>{live.textContent=''},5500)
}

function inboxBrowserButton(){
 const control=$('#inboxBrowser')
 if(!control)return
 control.hidden=!(window.isSecureContext&&window.Notification?.requestPermission)
 control.textContent=inbox.notify?t('Turn browser alerts off','إيقاف تنبيهات المتصفح'):t('Enable browser alerts while this page is open','تفعيل تنبيهات المتصفح أثناء فتح الصفحة')
 control.setAttribute('aria-pressed',String(inbox.notify))
}

// Opt-in lasts only for this page. No case details leave the workspace.
function inboxBrowserAlert(){
 try{
  inbox.systemAlert?.close()
  inbox.systemAlert=new Notification('Wifaq',{body:t('A case has an update. Open your adviser workspace.','يوجد تحديث لإحدى الحالات. افتح مساحة المستشار.'),tag:'wifaq-adviser'})
  inbox.systemAlert.onclick=()=>{window.focus();inbox.systemAlert?.close()}
 }catch{
  inbox.notify=false
  inboxBrowserButton()
  inboxToast(t('This browser only supports in-app alerts here.','يتيح هذا المتصفح التنبيهات داخل المنصة فقط.'))
 }
}

function inboxAlerts(alerts){
 const bell=$('#inboxBell')
 if(!bell)return
 const fresh=inbox.alerts&&alerts.some(a=>!a.seen&&!inbox.alerts.some(old=>old.id===a.id))
 inbox.alerts=alerts
 if(fresh)inboxToast(t('New case activity. Check notifications.','تحديث جديد لإحدى الحالات. راجع الإشعارات.'))
 if(fresh&&inbox.notify&&document.hidden)inboxBrowserAlert()
 const n=alerts.filter(a=>!a.seen).length
 const title=t('Notifications','الإشعارات')
 bell.setAttribute('aria-label',n?`${title} · ${n} ${t('unread','غير مقروءة')}`:title)
 bell.title=title
 $('#inboxCount').textContent=n?String(n):''
 $('#inboxPanel h2').textContent=title
 $('#inboxPanel [data-action=close-notifications]').setAttribute('aria-label',t('Close','إغلاق'))
 const list=$('#inboxAlerts')
 const html=alerts.map(a=>`<li class="${a.seen?'':'inboxUnread'}">
   <div><strong><bdi>${e(a.label)}</bdi></strong><span>${inboxEvent(a.kind)}</span><small>${e(inboxTime(a.created))}</small></div>
   ${a.seen?'':`<button class="secondary inboxLink" data-action="seen:${e(a.id)}">${t('Mark read','تحديد كمقروء')}</button>`}
  </li>`).join('')||`<li>${t('No notifications yet. Updates for your assigned couples will appear here.','لا توجد إشعارات بعد. ستظهر هنا تحديثات الحالات المسندة إليك.')}</li>`
 if(list._notices!==html){list.innerHTML=html;list._notices=html}
}

function closeInboxPanel(focus=false){
 const panel=$('#inboxPanel')
 if(!panel||panel.hidden)return
 panel.hidden=true
 $('#inboxBell').setAttribute('aria-expanded','false')
 if(focus)$('#inboxBell').focus()
}

document.addEventListener('click',event=>{
 if(!event.target.closest('#inboxPanel,#inboxBell'))closeInboxPanel()
})
document.addEventListener('keydown',event=>{
 if(event.key==='Escape')closeInboxPanel(true)
})

function clearInbox(){
 clearInterval(inbox.timer)
 clearTimeout(inbox.toast)
 inbox.version++
 inbox.notify=false
 inbox.systemAlert?.close()
 inbox.systemAlert=null
 inbox.timer=inbox.toast=inbox.alerts=null
 inbox.team=[]
 inbox.rows=[]
 inbox.keys=inbox.teamKey=null
 for(const selector of ['#inboxBell','#inboxPanel','#inboxToast'])$(selector)?.remove()
}

function syncInbox(){
 if(auth.role!=='adviser'){if(inbox.timer)clearInbox();return}
 if(!$('#inboxBell')){
  $('header nav').insertAdjacentHTML('afterbegin',`<button id="inboxBell" data-action="notifications" class="secondary" aria-expanded="false" aria-controls="inboxPanel">
   <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><path d="M5.5 10a6.5 6.5 0 0 1 13 0c0 4.1 1.3 5 2 6.2.4.7 0 1.3-.7 1.3H4.2c-.7 0-1.1-.6-.7-1.3.7-1.2 2-2.1 2-6.2ZM10 20.3a2.5 2.5 0 0 0 4 0M12 2v1.5"/></svg>
   <span id="inboxCount" aria-hidden="true"></span></button>`)
  $('header').insertAdjacentHTML('beforeend',`<aside id="inboxPanel" aria-labelledby="inboxPanelTitle" hidden>
   <div class="spread"><h2 id="inboxPanelTitle"></h2><button class="secondary" data-action="close-notifications">×</button></div>
   <ul id="inboxAlerts"></ul><button id="inboxBrowser" class="secondary inboxLink" data-action="browser-alerts" hidden></button></aside>`)
  document.body.insertAdjacentHTML('beforeend','<div id="inboxToast" role="status"></div>')
  inbox.timer=setInterval(pollInbox,10000)
  const version=inbox.version
  api('/notifications').then(r=>{if(version===inbox.version&&auth.role==='adviser'&&inbox.alerts===null)inboxAlerts(r.notifications)}).catch(()=>inboxDisconnected())
 }
 closeInboxPanel()
 inboxBrowserButton()
 const current=inbox.alerts
 inboxAlerts(current||[])
 inbox.alerts=current
}

function inboxDisconnected(){
 inboxToast(t('Could not refresh. Retrying automatically.','تعذّر التحديث. سنحاول مجددًا تلقائيًا.'))
}

async function pollInbox(){
 if(busy||auth.role!=='adviser'||!inbox.timer||inbox.polling)return
 inbox.polling=true
 const version=inbox.version,rev=revision
 try{
  const [updates,rows]=await Promise.all([api('/notifications'),view==='cases'?readInboxCases():null])
  if(busy||version!==inbox.version||rev!==revision||auth.role!=='adviser')return
  inboxAlerts(updates.notifications)
  if(rows&&view==='cases')inboxCards(...rows)
 }catch(err){
  if(version!==inbox.version||rev!==revision)return
  if([401,403].includes(err.status)){
   clearInbox()
   revision++
   stopAudio()
   resetDesk()
   caseId=''
   data=invites=null
   auth={}
   entry()
   showError(err)
  }else inboxDisconnected()
 }finally{inbox.polling=false}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)pollInbox()})
// Restored pages must check permissions before displaying an old workspace.
let restoreInbox=false
window.addEventListener('pagehide',event=>{
 if(auth.role!=='adviser')return
 clearInbox()
 if(!event.persisted)return
 restoreInbox=true
 revision++
 resetDesk()
 auth={}
 data=invites=null
 caseId=''
 shell('')
})
window.addEventListener('pageshow',event=>{
 if(event.persisted&&restoreInbox)location.reload()
})

async function refreshInboxList(message){
 const version=++inbox.version
 const [rows,updates]=await Promise.all([readInboxCases(),api('/notifications')])
 if(version!==inbox.version||auth.role!=='adviser'||view!=='cases')return
 inboxCards(...rows)
 inboxAlerts(updates.notifications)
 inboxToast(message)
}

async function inboxSubmit(formName,v){
 if(!auth.isOwner||view!=='cases')return
 if(formName==='adviser'){
  await api('/advisers',{email:v.email.trim()})
  $('[data-form=adviser]').reset()
  return refreshInboxList(t('Invitation created. Share the sign-in link privately.','أُنشئت الدعوة. شارك رابط الدخول على انفراد.'))
 }
 if(formName==='assign'){
  const row=inbox.rows.find(c=>c.id===v.caseId)
  const adviserId=v.adviserId||null
  if(!row)return
  if((row.adviserId||null)===adviserId)return inboxToast(t('Already assigned to this adviser.','الحالة مسندة إلى هذا المستشار بالفعل.'))
  const assignee=adviserId?inbox.team.find(a=>a.id===adviserId&&a.accepted)?.email:t('you','أنت')
  if(!assignee)return
  const question=t(`Assign “${row.label}” to ${assignee}? Only the new adviser can open this case and see submitted answers.`,`هل تريد إسناد «${row.label}» إلى ${assignee}؟ سيتمكن المستشار الجديد وحده من فتح الحالة ورؤية الإجابات المرسلة.`)
  const warning=row.closed?'':t(' Any active session will end. Both participants must confirm consent and parent approval again.',' ستنتهي أي جلسة نشطة وسيلزم تأكيد موافقة الطرفين وإقرار موافقة ولي الأمر مجددًا.')
  if(!confirm(question+warning)){
   const form=[...document.querySelectorAll('[data-form=assign]')].find(f=>f.elements.caseId.value===v.caseId)
   form?.reset()
   if(form)inboxAssignDraft(form)
   return
  }
  await api('/assign',{caseId:v.caseId,adviserId})
  return refreshInboxList(t('Adviser updated.','تم تغيير المستشار.'))
 }
}

async function inboxAction(act,id){
 if(auth.role!=='adviser')return
 if(act==='close-notifications')return closeInboxPanel(true)
 if(act==='browser-alerts'){
  if(inbox.notify){
   inbox.notify=false
   inbox.systemAlert?.close()
  }else{
   // A browser permission prompt must not block session or access checks.
   const button=$('#inboxBrowser')
   button.disabled=true
   const finish=permission=>{
    if(!button.isConnected)return
    button.disabled=false
    inbox.notify=permission==='granted'
    if(!inbox.notify)inboxToast(t('Browser alerts unavailable. Updates will still appear here.','تنبيهات المتصفح غير متاحة. ستظل التحديثات تظهر هنا.'))
    inboxBrowserButton()
   }
   try{Notification.requestPermission().then(finish).catch(()=>finish('denied'))}
   catch{finish('denied')}
  }
  return inboxBrowserButton()
 }
 if(act==='notifications'){
  const panel=$('#inboxPanel')
  if(!panel.hidden)return closeInboxPanel(true)
  panel.hidden=false
  $('#inboxBell').setAttribute('aria-expanded','true')
  $('#inboxPanel [data-action=close-notifications]').focus()
  const version=++inbox.version
  try{
   const r=await api('/notifications')
   if(version===inbox.version)inboxAlerts(r.notifications)
  }catch(err){closeInboxPanel();throw err}
  return
 }
 if(act==='seen'){
  const version=++inbox.version
  await api('/notifications',{id})
  if(version!==inbox.version)return
  inboxAlerts(inbox.alerts.map(a=>String(a.id)===id?{...a,seen:1}:a))
  if(!$('#inboxPanel').hidden)($('#inboxAlerts button')||$('#inboxPanel button')).focus({preventScroll:true})
  return
 }
 if(!auth.isOwner||view!=='cases')return
 if(act==='copy-adviser'){
  try{
   await navigator.clipboard.writeText(location.origin+'/adviser')
   inboxToast(t('Sign-in link copied.','نُسِخ رابط الدخول.'))
  }catch{inboxToast(t('Select the link above to copy it.','حدّد الرابط أعلاه لنسخه.'))}
 }
 if(act==='revoke-adviser'){
  const adviser=inbox.team.find(a=>a.id===id)
  if(!adviser)return
  const prompt=adviser.accepted?t(`Revoke access for ${adviser.email}? All their cases return to you. Active sessions end and participants must confirm consent again on open cases.`,`هل تريد إلغاء صلاحيات ${adviser.email}؟ ستعود كل الحالات إليك وتنتهي الجلسات النشطة ويجب تجديد موافقة الطرفين في الحالات المفتوحة.`):t(`Cancel the invitation to ${adviser.email}?`,`هل تريد إلغاء دعوة ${adviser.email}؟`)
  if(!confirm(prompt))return
  await api('/revoke-adviser',{adviserId:id})
  return refreshInboxList(adviser.accepted?t('Adviser access revoked.','أُلغيت صلاحيات المستشار.'):t('Invitation cancelled.','أُلغيت الدعوة.'))
 }
 if(act==='audit'){
  const card=[...document.querySelectorAll('.inboxCase')].find(el=>el.dataset.caseId===id)
  if(!card)return
  const list=card.querySelector('.inboxAudit'),button=card.querySelector('[data-action^="audit:"]')
  if(list.hidden){
   const r=await api('/audit?caseId='+encodeURIComponent(id))
   list.innerHTML=r.events.map(ev=>`<div><strong>${inboxEvent(ev.kind)}</strong> <bdi>${e(ev.actor)}</bdi> <small>${e(inboxTime(ev.created))}</small></div>`).join('')||t('No activity yet.','لا يوجد نشاط بعد.')
  }
  list.hidden=!list.hidden
  button.setAttribute('aria-expanded',String(!list.hidden))
 }
}
