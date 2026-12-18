// Phase two reuses submitted answers. The current prototype simulates the other people and audio.
function engagementEntry(){return model.process==='engagement'}
function intakePartner(){
 return `${chip(t('أُرسلت إجابتك','Your answers are submitted'),'check','sage')}
 ${heading(t('دور الطرف الآخر','Your partner’s turn'))}
 <p>${t('يجيب كل طرف على انفراد، ويراجع ثم يرسل إجاباته.','Each person answers privately, then reviews and submits.')}</p>
 ${btn('partnerBegin',t('محاكاة دخول الطرف الآخر','Simulate partner sign-in'),'user-round')}
 <small>${t('تبديل أدوار تجريبي في هذا التبويب. لا تُرسل دعوة حقيقية.','Demo role switch in this tab. No real invitation is sent.')}</small>`
}
function directSubmit(){
 const i=model.intake,p=me()
 i.submitted[p.id]=true
 if(p.id===i.owner)return navigate('partner-intake')
 model.id=model.account=model.preview=i.owner
 model.draft=structuredClone(person(i.owner).answers)
 model.priorities={...person(i.owner).priorities}
 const request=Matching.select(model.db,questions,i.owner,i.partner,true,now())
 const c=Matching.respond(model.db,i.partner,true,now())
 Object.assign(c,{sessions:[],recommendations:{},decisions:{},stages:{}})
 model.intake.done=true
 initializeEngagement(c,'direct')
 navigate('engagement')
}
function partnerBegin(){
 if(!model.intake?.submitted[model.intake.owner])return
 model.id=model.account=model.preview=model.intake.partner
 model.draft={};model.priorities={};model.i=0;model.editing=false
 navigate('intro')
}
function initializeEngagement(c,source='matching'){
 if(c.engagement)return c.engagement
 const r=envFor(c).match
 const sorted=Object.keys(r.topics).sort((a,b)=>r.topics[b]-r.topics[a])
 const topics=[...new Set([sorted[0],...r.discuss].filter(Boolean))].slice(0,3)
 c.engagement={source,referenceSessions:6,plannedSessions:6,approvals:{},sessions:[],report:null,closed:false,privateRequests:{},topics}
 addEngagementSession(c)
 return c.engagement
}
function addEngagementSession(c){
 const e=c.engagement
 if(e.closed||e.report||e.sessions.some(s=>s.status!=='completed'))return
 const n=e.sessions.length+1
 e.sessions.push({id:'E'+n,number:n,status:'draft',topics:[...e.topics],slot:'',privateNotes:'',sharedNotes:'',seconds:0,topicIndex:0})
}
const engagementApproved=e=>['self','partner','parentA','parentB'].every(k=>e.approvals[k]===true)
const activeEngagement=e=>e.sessions.find(s=>s.status!=='completed')
const completedEngagement=e=>e.sessions.filter(s=>s.status==='completed')
const sessionStamp=slot=>slot?new Intl.DateTimeFormat(t('ar-AE','en-GB'),{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Dubai'}).format(new Date(slot+'+04:00')):''
const engagementPartners=c=>[demoName(person(c.a)),partnerName(person(c.b))]
const engStaff=()=>model.screen==='engagement-advisor'
function sessionReference(e){
 return `<article class="referenceCard"><b>${t('الخطة المقترحة','Draft plan')} · ${e.plannedSessions||6} ${t('جلسات','sessions')}</b>
 <small>${t('مرجع PREP: ٦ جلسات × ساعتين إلى ساعتين ونصف','PREP reference: 6 sessions × 2–2.5 hours')}</small>
 <details><summary>${t('لماذا هذا العدد؟','Why this count?')}</summary><p>${t('هذه صيغة منشورة لبرنامج تثقيفي، وليست عددًا مثبتًا لكفاية التعرّف أو قاعدة معتمدة لوِفاق. تُراجع الخطة مع مختص وتُختبر محليًا. لا نفرض حدّ ساعات في العرض.','This is a published education format, not a validated Wifaq requirement or proof that a couple knows each other sufficiently. Professional review and local validation are needed. No speaking-hour minimum is enforced in this demo.')}</p>
 <a href="https://www.ncbi.nlm.nih.gov/books/NBK236314/" target="_blank" rel="noopener">${t('مرجع PREP','PREP reference')}</a> · <a href="https://link.springer.com/article/10.1007/s11121-024-01761-z" target="_blank" rel="noopener">${t('مثال بحثي آخر بأربع جلسات','A research example with four sessions')}</a></details></article>`
}
function engagementTop(c){
 return `${chip(t('المرحلة الثانية · الخِطبة','Phase two · Engagement'),'users-round','sage')}
 ${heading(t('رحلتكما مع المستشارة','Your journey with the adviser'))}
 <small>${c.engagement.source==='matching'?t('أُعيد استخدام إجاباتكما السابقة · دون تكرار الاستبيان','Previous submissions reused · No repeat questionnaire'):t('أرسل الطرفان الاستبيان · لا حاجة للترشيحات','Both questionnaires submitted · Matching is skipped')}</small>`
}
function engagementConsent(e){
 return `<form data-form="eng-consent"><fieldset class="stack"><legend>${t('الموافقة على جلسات الخِطبة','Consent for engagement sessions')}</legend>
 ${[['self',t('أوافق على المشاركة','I agree to take part')],['partner',t('الطرف الآخر يوافق','My partner agrees')],['parentA',t('يوافق أحد والديّ أو وليّ أمري','My parent or guardian approves')],['parentB',t('يوافق أحد والدي الطرف الآخر أو وليّ أمره','My partner’s parent or guardian approves')]].map(([k,label])=>check(k,label,e.approvals[k]).replace('type="checkbox"','type="checkbox" required')).join('')}
 </fieldset><small>${t('محاكاة أربع موافقات منفصلة. يمكن لأي طرف الانسحاب.','Four separate approvals are simulated. Either person can withdraw.')}</small>
 ${submit(t('حفظ الموافقات','Save approvals'),'shield-check')}</form>`
}
function topicPurpose(c,key){return envFor(c).match.agreements.includes(key)?t('تعزيز الاتفاق','Build on agreement'):t('توضيح الاختلاف','Explore differences')}
function sessionTopics(c,s){
 return `<div class="engTopics">${s.topics.map(k=>`<span>${icon('message-circle',17)}<span>${topic(k)}<small>${topicPurpose(c,k)}</small></span></span>`).join('')}</div>`
}
function engagementHistory(c,staffView=false){
 const sessions=completedEngagement(c.engagement)
 if(!sessions.length)return ''
 return details(t('الجلسات السابقة','Previous sessions')+' · '+sessions.length,sessions.map(s=>`<article class="engHistory"><b>${t('جلسة ','Session ')+s.number}</b>${sessionTopics(c,s)}
 ${s.sharedNotes?`<p dir="auto">${escape(s.sharedNotes)}</p>`:t('لم يُضف ملخّص مشترك بعد.','No shared recap added yet.')}
 ${staffView?`<form data-form="eng-recap"><input type="hidden" name="session" value="${s.id}"><label class="field">${t('ملخّص مشترك للطرفين','Shared recap for both participants')}<textarea name="recap" rows="2" maxlength="700" dir="auto">${escape(s.sharedNotes)}</textarea></label>${submit(t('حفظ الملخّص','Save recap'),'check','secondary')}</form>`:''}</article>`).join(''))
}
function engagementControls(){return `<div class="engControls">${btn(engStaff()?'eng-participant':'eng-adviser',engStaff()?t('عرض المشارك','Participant view'):t('مساحة المستشارة · تجريبي','Adviser view · Demo'),engStaff()?'user-round':'headset','secondary')}
 ${link('eng-help',t('دعم خاص أو انسحاب','Private support or withdrawal'),'lock-keyhole')}</div>`}
function engagementView(){
 const c=current(),e=c.engagement,s=activeEngagement(e)
 if(e.closed)return mark('lock-keyhole')+heading(t('انتهت المشاركة','Participation ended'))+btn('home',t('الرئيسية','Home'),'home')
 if(s?.status==='live')return engagementCall(c,s)+engagementControls()
 return `${engagementTop(c)}${sessionReference(e)}
 ${!engagementApproved(e)?engagementConsent(e):e.report?engagementReport(c):s?`<article class="engNext"><div class="split"><h2>${t('الجلسة ','Session ')+s.number}</h2>${chip(s.status==='scheduled'?t('موعد تجريبي','Demo appointment'):t('تُعدّها المستشارة','Adviser planning'),'calendar-days')}</div>
 ${sessionTopics(c,s)}${s.slot?`<p>${sessionStamp(s.slot)} · ${t('توقيت الإمارات','UAE time')}</p>`:''}
 ${s.status==='scheduled'?btn('eng-join',t('دخول الجلسة التجريبية','Join demo session'),'phone'):btn('eng-adviser',t('إعداد الجلسة بدور المستشارة','Plan session as adviser'),'headset','secondary')}</article>`:
 `<article class="engNext"><h2>${t('اكتملت الجلسة','Session completed')}</h2><p>${t('يمكن للمستشارة إضافة جلسة أو إعداد التقرير.','The adviser can add another session or prepare the report.')}</p>${btn('eng-add',t('طلب جلسة أخرى','Request another session'),'calendar-plus','secondary')}</article>`}
 ${engagementHistory(c)}${engagementControls()}`
}
function engagementPrompt(key){
 const questions={
 home:t('ما الخطة التي تناسبكما للسكن، وما الذي يحتاج إلى اتفاق؟','Which housing plan works for both of you, and what still needs agreement?'),
 work:t('كيف تدعمان طموحات بعضكما ومسؤوليات الرعاية؟','How will you support each other’s work ambitions and caring responsibilities?'),
 kids:t('ما التوقعات المشتركة حول الأطفال ورعايتهم؟','Which expectations about children and caring for them do you share?'),
 faith:t('كيف تدعمان قيمكما وتحترمان اختلاف الرأي؟','How will you support shared values and respect different views?'),
 money:t('ما الذي تتفقان عليه في الإنفاق والادخار؟','What can you agree on about spending and saving?'),
 fam:t('كيف تتفقان على دور الأسرة والخصوصية؟','How will you agree on family involvement and privacy?'),
 life:t('كيف توازنان بين الوقت معًا ووقت كل منكما؟','How will you balance shared time and individual time?'),
 pers:t('كيف تودّان معالجة الخلاف والتواصل بعده؟','How would you like to handle and repair a disagreement?'),
 int:t('ما الاهتمام المشترك الذي تودّان تخصيص وقت له؟','Which shared interest would you like to make time for?')}
 return questions[key]
}
function engagementCall(c,s){
 const topicKey=s.topics[s.topicIndex],names=engagementPartners(c)
 return `${chip(t('جلسة تجريبية · بلا صوت أو تسجيل','Demo session · No audio or recording'),'headset','sage')}
 <div class="split"><h1>${t('الجلسة ','Session ')+s.number}</h1><bdi id="engTimer">${Math.floor(s.seconds/60)}:${String(s.seconds%60).padStart(2,'0')}</bdi></div>
 <div class="guests engGuests">${[...names,bi('نورة','Noura')].map((n,i)=>`<div><b>${i===2?icon('headset',21):escape(n[ui.lang].slice(0,1))}</b><strong>${local(n)}</strong>${i===2?`<small>${t('المستشارة الأسرية','Family adviser')}</small>`:''}</div>`).join('')}</div>
 <article class="engFocus"><small>${topicPurpose(c,topicKey)}</small><h2>${topic(topicKey)}</h2><p>${engagementPrompt(topicKey)}</p>
 ${s.topics.length>1?btn('eng-topic',t('الموضوع التالي','Next topic'),'message-circle','link'):''}</article>
 <div class="callControls engCallControls">${btn('eng-pause',s.paused?t('استئناف','Resume'):t('إيقاف مؤقت','Pause'),s.paused?'play':'pause','secondary')}${btn('eng-end',t('إنهاء الجلسة','End session'),'phone-off','danger')}</div>
 ${s.paused?note(t('الجلسة متوقفة مؤقتًا','Session paused'),'pause'):''}`
}
function engagementAdviser(){
 const c=current(),e=c.engagement,s=activeEngagement(e),done=completedEngagement(e)
 if(e.closed)return engagementView()
 const selected=s?.topics||e.topics
 const slots=s?.slot||(new Date(now()+86400000).toISOString().slice(0,10)+'T18:00')
 const planning=s&&s.status!=='live'?`<form data-form="eng-plan" class="engPlan"><h2>${t('إعداد الجلسة ','Plan session ')+s.number}</h2>
 <fieldset class="stack"><legend>${t('مواضيع الجلسة','Session topics')}</legend>${Object.keys(subjects).map(k=>check(k,topic(k)+' · '+topicPurpose(c,k),selected.includes(k))).join('')}</fieldset>
 <label class="field">${t('موعد تجريبي · توقيت الإمارات','Demo time · UAE time')}<input type="datetime-local" name="slot" required value="${slots}"></label>
 ${submit(t('حفظ المواضيع والموعد','Save topics and time'),'calendar-check')}
 <small>${t('عدد الجلسات مرجع تخطيطي، لا معيار اكتمال مُثبت.','The session count is a planning reference, not a validated completion standard.')}</small></form>`:''
 const reportForm=done.length&&!s&&!e.report?`<form data-form="eng-report" class="engPlan"><h2>${t('التقرير الختامي','Final report')}</h2><small>${t('وثّق سبب إنهاء الخطة والخطوات التالية، خاصة عند تعديل عدد الجلسات.','Document why the plan is closing and the next steps, especially if the session count changes.')}</small>
 <label class="field">${t('الرأي الاستشاري','Advisory opinion')}<select name="opinion" required><option value="">${t('اختر','Choose')}</option><option value="discuss">${t('نقاط تحتاج إلى متابعة','Points need follow-up')}</option><option value="continue">${t('يمكن المتابعة مع الخطة المتفق عليها','Proceed with the agreed plan')}</option><option value="insufficient">${t('المعلومات غير كافية لإبداء رأي','Insufficient information for an opinion')}</option></select></label>
 <label class="field">${t('الأسباب والخطوات التالية المشتركة','Shared reasons and next steps')}<textarea name="reasons" required maxlength="1000" rows="3" dir="auto" placeholder="${t('من الحوار المشترك فقط، دون إجابات أو ملاحظات خاصة','Use shared discussion only. Exclude private answers and notes.')}"></textarea></label>
 ${submit(t('إصدار تقرير تجريبي للطرفين','Issue sample report for both participants'),'clipboard-check')}</form>`:''
 return `${Advisor.render(c,envFor(c))}${sessionReference(e)}
 <form data-form="eng-count"><label class="field">${t('عدد الجلسات المقترح بعد المراجعة','Proposed session count after review')}<input type="number" name="count" min="1" max="24" required value="${e.plannedSessions||6}"></label>${submit(t('حفظ الخطة','Save plan'),'check','secondary')}</form>
 <div class="engPlanSummary"><small>${t('الجلسات المكتملة','Completed sessions')} · ${done.length}</small>${!s&&!e.report?btn('eng-add',t('إضافة الجلسة التالية','Add next session'),'calendar-plus','secondary'):''}</div>
 ${planning}${s?.status==='live'?note(t('الجلسة جارية. عد لعرض المشارك لإدارتها.','Session in progress. Return to the participant view to manage it.'),'phone'):''}
 ${engagementHistory(c,true)}${reportForm}${e.report?engagementReport(c,true):''}
 ${Object.keys(e.privateRequests).length?details(t('طلبات الدعم الخاصة','Private support requests'),Object.values(e.privateRequests).map(r=>`<p>${r.withdraw?t('طلب انسحاب خاص','Private withdrawal request'):t('طلب دعم خاص','Private support request')} · ${r.guide==='male'?t('المستشار الأسري','Male adviser'):t('المستشارة الأسرية','Female adviser')}</p>`).join('')):''}
 ${engagementControls()}`
}
function engagementReport(c,staffView=false){
 const e=c.engagement,r=e.report
 const opinions={discuss:t('نقاط تحتاج إلى متابعة','Points need follow-up'),continue:t('المتابعة مع الخطة المتفق عليها','Proceed with the agreed plan'),insufficient:t('المعلومات غير كافية','Insufficient information')}
 return `<article class="engReport">${chip(t('تقرير تجريبي','Sample report'),'clipboard-check','peach')}<h2>${t('رأي المستشارة الأسرية','Adviser’s opinion')}</h2>
 <small>${engagementPartners(c).map(local).join(' · ')}</small><strong>${opinions[r.opinion]}</strong><p dir="auto">${escape(r.reasons)}</p>
 <small>${t('المستشارة الأسرية · نورة','Family adviser · Noura')} · ${date(r.issuedAt)}</small>
 <small>${t('القرار لكما. لا يتنبأ هذا الرأي بنجاح الزواج، ولا يُرسل إلى أي جهة.','The decision is yours. This opinion does not predict marriage outcomes and is not sent to any organisation.')}</small>
 ${btn('eng-download',t('تنزيل التقرير المشترك','Download shared report'),'save','secondary')}
 ${staffView?'':btn('eng-finish',t('إكمال الرحلة وتقييم وِفاق','Finish journey and rate Wifaq'),'circle-check')}</article>`
}
function downloadEngagementReport(c){
 const e=c.engagement,r=e.report;if(!r)return
 const names=engagementPartners(c).map(local).join(' · ')
 const opinion={discuss:t('نقاط تحتاج إلى متابعة','Points need follow-up'),continue:t('المتابعة مع الخطة المتفق عليها','Proceed with the agreed plan'),insufficient:t('المعلومات غير كافية','Insufficient information')}[r.opinion]
 const history=completedEngagement(e).map(s=>`<section><h2>${t('الجلسة ','Session ')+s.number}</h2><p>${s.topics.map(topic).join(' · ')}</p><p>${escape(s.sharedNotes)}</p></section>`).join('')
 const body=`<!doctype html><html lang="${ui.lang}" dir="${t('rtl','ltr')}"><meta charset="utf-8"><title>Wifaq</title><style>body{font:18px/1.7 system-ui;max-width:760px;margin:45px auto;padding:20px}h1,h2{color:#52264e}p{white-space:pre-wrap}</style><h1>${t('تقرير وِفاق التجريبي','Wifaq sample report')}</h1><p>${names}</p><h2>${opinion}</h2><p>${t('المستشارة الأسرية · نورة','Family adviser · Noura')} · ${date(r.issuedAt)}</p><p>${t('الجلسات المكتملة','Completed sessions')} · ${completedEngagement(e).length}</p><p>${escape(r.reasons)}</p>${history}<p>${t('رأي استشاري تجريبي. القرار للطرفين. لا يُرسل التقرير لأي جهة.','Simulated advisory opinion. Both participants decide. No report is sent externally.')}</p></html>`
 const url=URL.createObjectURL(new Blob([body],{type:'text/html;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='Wifaq-engagement-report.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
function engagementHandle(action,data={}){
 const c=current(),e=c?.engagement;if(!e||e.closed)return
 const s=activeEngagement(e),key=action.replace('eng-','')
 if(key==='adviser')return navigate('engagement-advisor')
 if(key==='participant')return navigate('engagement')
 if(key==='consent')e.approvals=Object.fromEntries(['self','partner','parentA','parentB'].map(k=>[k,data[k]==='on']))
 if(key==='count'&&engStaff()&&Number.isInteger(Number(data.count))&&Number(data.count)>=1&&Number(data.count)<=24)e.plannedSessions=Number(data.count)
 if(key==='add'&&engagementApproved(e))addEngagementSession(c)
 if(key==='plan'&&engStaff()&&s&&s.status!=='live'&&!e.report){
  const topics=Object.keys(subjects).filter(k=>data[k]==='on')
  if(!topics.length)return say(t('اختر موضوعًا واحدًا على الأقل.','Choose at least one topic.'))
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(data.slot||'')||!Number.isFinite(new Date(data.slot+'+04:00').getTime()))return
  s.topics=topics;s.slot=data.slot;s.status='scheduled';s.topicIndex=0
 }
 if(key==='join'&&engagementApproved(e)&&s?.status==='scheduled'){s.status='live';s.paused=false;model.screen='engagement'}
 if(key==='topic'&&s?.status==='live')s.topicIndex=(s.topicIndex+1)%s.topics.length
 if(key==='pause'&&s?.status==='live')s.paused=!s.paused
 if(key==='end'&&s?.status==='live')return popup(t('إنهاء هذه الجلسة؟','End this session?'),btn('eng-endConfirm',t('تأكيد إنهاء الجلسة','Confirm end session'),'phone-off','danger')+btn('close',t('رجوع','Back'),'','link'))
 if(key==='endConfirm'&&s?.status==='live'){s.status='completed';s.completedAt=now();s.paused=false;model.screen='engagement'}
 if(key==='recap'&&engStaff()){
  const past=e.sessions.find(x=>x.id===data.session&&x.status==='completed')
  if(past)past.sharedNotes=String(data.recap||'').trim().slice(0,700)
 }
 if(key==='report'&&engStaff()&&!s&&completedEngagement(e).length&&!e.report){
  if(!['continue','discuss','insufficient'].includes(data.opinion)||!String(data.reasons||'').trim())return
  e.report={opinion:data.opinion,reasons:String(data.reasons).trim().slice(0,1000),issuedAt:now()}
 }
 if(key==='download')return downloadEngagementReport(c)
 if(key==='finish'&&e.report&&!s){model.after={...(model.after||{}),closed:false};countStep('complete');return navigate('finish')}
 if(key==='help')return popup(t('دعم خاص','Private support'),`<form data-form="eng-support"><label class="field">${t('من تودّ التواصل معه؟','Who would you like to contact?')}<select name="guide"><option value="female">${t('المستشارة الأسرية','Female family adviser')}</option><option value="male">${t('المستشار الأسري','Male family adviser')}</option></select></label>${check('withdraw',t('أودّ الانسحاب من البرنامج','I want to withdraw from the programme'))}${submit(t('تسجيل طلب خاص تجريبي','Record private demo request'),'lock-keyhole')}</form>`)
 if(key==='support'){
  e.privateRequests[me().id]={guide:data.guide==='male'?'male':'female',withdraw:data.withdraw==='on'}
  if(data.withdraw==='on'){e.closed=true;if(s?.status==='live')s.paused=true}
  else say(t('سُجّل طلب الدعم التجريبي بشكل خاص.','Private demo support request recorded.'))
 }
 show(true)
}
function engagementTick(){
 const e=current()?.engagement,s=e&&activeEngagement(e)
 if(e?.closed||model.screen!=='engagement'||s?.status!=='live'||s.paused)return
 s.seconds++
 const el=$('#engTimer');if(el)el.textContent=Math.floor(s.seconds/60)+':'+String(s.seconds%60).padStart(2,'0')
}
