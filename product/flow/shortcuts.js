// Presentations use a separate sample journey. Keep the participant's actual tab state to restore.
const demoStops=()=>[
 ['question',t('الاستبيان','Questionnaire'),'clipboard-list'],
 ['priorities',t('الأولويات','Priorities'),'settings-2'],
 ['matches',t('الترشيحات','Matches'),'users-round'],
 ['consent',t('موافقات الجلسة','Conversation approvals'),'shield-check'],
 ['call',t('الحوار التجريبي','Demo conversation'),'phone'],
 ['advisor',t('مساحة المستشارة','Adviser workspace'),'headset'],
 ['engagement',t('خطّة الخِطبة','Engagement plan'),'book-open-check'],
 ['engagementAdviser',t('مستشارة الخِطبة','Engagement adviser'),'headset'],
 ['engagementCall',t('جلسة الخِطبة','Engagement session'),'phone'],
 ['report',t('تقرير المستشارة','Adviser report'),'clipboard-check'],
 ['survey',t('التقييم النهائي','Final survey'),'message-circle']
]
function demoMenu(){
 if(!model.account)return
 popup(t('اختصارات العرض','Demo shortcuts'),
 `<p>${t('انتقل إلى أي مرحلة ببيانات جاهزة. نحفظ مكانك في رحلتك للعودة إليه.','Jump to a stage with sample data. Your current journey is kept so you can return.')}</p>
 <div class="demoStops">${demoStops().map(([key,title,ico])=>btn('demoJump:'+key,title,ico,'secondary')).join('')}</div>
 <small>${t('الموافقات والمكالمة محاكاة. العرض لا يضيف إتمامًا أو تقييمًا للعدّادات العامة.','Approvals and calls are simulated. Presenting does not add completions or ratings to public totals.')}</small>
 ${model.presenting?btn('demoExit',t('العودة لرحلتي','Return to my journey'),'user-round'):''}`)
}
function demoBanner(){
 return model.presenting?`<div class="demoStrip" role="status"><span>${icon('play',16)}${t('وضع العرض · بيانات جاهزة وخطوات مُحاكاة','Presentation mode · Sample data and simulated steps')}</span>${btn('demoExit',t('العودة لرحلتي','Return to my journey'),'user-round','link')}</div>`:''
}
function demoJump(target){
 if(!model.account||!demoStops().some(([key])=>key===target))return
 const backup=model.presenting?model.demoBackup:structuredClone(model)
 if(backup.after?.inCall)backup.after.booking.paused=true
 const backupCase=backup.db.cases[backup.db.users[backup.id].caseId]
 const live=backupCase?.engagement?.sessions.find(s=>s.status==='live');if(live)live.paused=true
 const lang=model.lang
 const id=backup.account==='advisor'?'B':backup.id
 model=fresh()
 Object.assign(model,{id,account:id,preview:id,lang,presenting:true,demoBackup:backup,route:'find'})
 const p=me(),seed=Matching.seed(questions).users[id]
 model.draft=structuredClone(seed.answers)
 if(model.draft.q1===0)delete model.draft.q2
 model.priorities={...seed.priorities}
 Object.assign(p,{answers:structuredClone(model.draft),priorities:{...model.priorities},version:1,updatedAt:now()})
 if(['question','priorities','matches'].includes(target))return navigate(target)
 const invitation=Matching.select(model.db,questions,id,other(),true,now())
 const c=Matching.respond(model.db,invitation.to,true,now())
 Object.assign(c,{sessions:[],recommendations:{},decisions:{},stages:{}})
 setStage(c,'conversation')
 beginSession(c)
 const a=model.after
 // Initialise shared components, then simulate consent only for the later presentation stages.
 After.render(a)
 if(target==='consent')return navigate('session')
 After.handle('after-consent',{consent:'on',partner:'on',parentA:'on',parentB:'on'},a)
 After.handle('after-propose',{slot:a.slots[0],parent:'none'},a)
 After.handle('after-join',{},a)
 if(target==='call')return navigate('session')
 After.handle('after-leave',{},a)
 After.handle('after-call:end',{},a)
 c.sessions=[{id:'joint',completedAt:now(),duration:0}]
 setStage(c,'decision')
 if(target==='advisor')return navigate('advisor')
 c.decisions={a:true,b:true}
 setStage(c,'record')
 record(c)
 const e=c.engagement
 e.approvals={self:true,partner:true,parentA:true,parentB:true}
 if(target==='engagementAdviser')model.screen='engagement-advisor'
 if(target==='engagementCall'){
  const session=e.sessions[0]
  session.status='live';session.slot=new Date(now()+86400000).toISOString().slice(0,10)+'T18:00'
  model.screen='engagement'
 }
 if(target==='report'){
  const session=e.sessions[0];session.status='completed';session.completedAt=now()
  e.report={opinion:'discuss',reasons:t('نقترح مواصلة مناقشة التوقعات المشتركة حول السكن والمال.','Continue discussing shared expectations about housing and finances.'),issuedAt:now()}
  model.screen='engagement'
 }
 if(target==='survey'){a.done=true;model.screen='finish'}
 show()
}
function demoExit(){
 if(!model.presenting||!model.demoBackup)return
 const lang=model.lang
 model=model.demoBackup
 model.lang=lang
 show()
 tick()
}
