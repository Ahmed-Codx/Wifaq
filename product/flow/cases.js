const compare=(a,b)=>Matching.compare(questions,a,b)
const score=x=>`<bdi>${x.toFixed(1)}%</bdi>`
const labels=ks=>ks.map(topic).join(t('، ', ', '))
const agreements=r=>`<div class="metaRow">${r.agreements.map(k=>chip(topic(k),'check','sage')).join('')}</div>`
function bars(r){
 return `<div class="scores">${Object.entries(r.topics).map(([key,x])=>`<div><div class="split"><b>${topic(key)}</b><bdi>${Math.round(x*100)}%</bdi></div><progress aria-label="${topic(key)}" value="${x}" max="1"></progress></div>`).join('')}</div>`
}
const blurb=()=>t('النسبة تقارن التفضيلات فقط.','Scores compare preferences only.')
const about=p=>`${p.age} · ${city(p)}`
function publicDetails(p){
 // Only public descriptors and shared topics. Never include custom text or private answers here.
 const summary=['q1','q2','q3','q4','q5','q6'].map(id=>questions.find(q=>q.id===id)).filter(q=>typeof p.answers[q.id]==='number')
 const titles={q1:t('الحالة الاجتماعية','Marital history'),q2:t('الأبناء','Children'),q3:t('المؤهّل','Education'),q4:t('قطاع العمل','Sector'),q5:t('ساعات العمل','Schedule'),q6:t('التدخين','Smoking')}
 return '<div>'+row(t('العمر والإمارة','Age and emirate'),about(p))+summary.map(q=>row(titles[q.id],answer(q,p))).join('')+row(t('تمّ اختيار ممثّل للأسرة','Family representative nominated'),p.familyRep?t('نعم','Yes'):t('لا','No'))+'</div>'
}
function profile(p,r,selectable=true){
 return `<div class="split"><h3>${about(p)}</h3><b class="percent">${score(r.mutual)}</b></div>
 ${agreements(r)}
 <div class="plan"><b>${t('للنقاش','To discuss')}</b><p>${labels(r.discuss)}</p></div>
 ${details(t('نبذة عن الشخص','Profile details'),publicDetails(p))}
 ${details(t('التقارب حسب الموضوع','Alignment by topic'),bars(r)+'<small>'+blurb()+'</small>')}
 ${selectable?plus('select:'+p.id,t('اختيار','Select')):''}`
}
function matchCard(p){
 const r=compare(me(),p), saved=me().saved.includes(p.id)
 return `<article class="match">
 <div class="split"><h2>${about(p)}</h2>
 <div class="pct"><b>${score(r.mutual)}</b><small>${t('تقارب','alignment')}</small></div></div>
 ${agreements(r)}
 <div class="matchActions">
 <button class="mini ${saved?'saved':''}" aria-label="${saved?t('إزالة من المحفوظات','Unsave'):t('حفظ','Save')}" aria-pressed="${saved}" data-act="save:${p.id}">${icon('bookmark')}</button>
 ${link('profile:'+p.id,t('التفاصيل','Details'))}
 ${btn('select:'+p.id,t('اختيار','Select'),next(),'secondary trailing')}</div></article>`
}
function matches(){
 const p=me(), ids=Matching.set(model.db,questions,p.id,false,now()), saved=p.saved.filter(k=>compare(p,person(k)).eligible)
 const list=model.saved?saved:ids
 return `<div class="split"><h1>${model.saved?t('المحفوظات','Saved'):t('ترشيحاتك','Your matches')}</h1>${link('saves',model.saved?t('الترشيحات','Matches'):t('المحفوظات','Saved')+' · '+saved.length,'bookmark')}</div>
 <small>${t('شخصيات خيالية','Fictional profiles')} · ${blurb()}</small>
 ${p.reviewRequired?btn('clearReview',t('محاكاة موافقة المستشارة أولًا','Simulate adviser clearance first'),'headset'):''}
 <div class="stack">${list.map(k=>matchCard(person(k))).join('')||note(model.saved?t('لا ترشيحات محفوظة.','No saved matches.'):t('لا ترشيحات حاليًا.','No matches yet.'))}</div>
 ${model.saved?goBack('saves'):btn('refresh',t('مجموعة جديدة','New set')+' · '+ (2-p.refreshes)+'/2','refresh-cw','secondary',p.refreshes>=2?'disabled':'')}
 ${details(t('كيف نختار؟','How matching works'),`<p>${t('حتى خمسة ترشيحات أسبوعيًا تراعي شروط الطرفين بنسبة تقارب 70٪ أو أكثر. قد نضيف شخصيات خيالية لإكمال المجموعة.','Up to five profiles meet both people’s criteria with at least 70% alignment. The demo may generate extra profiles.')}</p><p>${t('يمكنك تحديث القائمة مرتين أسبوعيًا وحفظ عشرة ترشيحات. لا تتكرّر الأسماء غير المحفوظة طوال 90 يومًا.','Two refreshes per week. Save up to ten profiles. Unsaved profiles stay out of new sets for 90 days.')}</p>`)}
 ${link('revise',t('تعديل إجاباتي','Edit answers'),'pencil')}`
}
function named(){
 return `${mark('users-round')+heading(t('طلب تعارف مع ','Introduction to ')+'<bdi>'+escape(model.first)+'</bdi>')}
 <small>${t('لن نرسل دعوة حقيقية.','No real invitation will be sent.')}</small>
 ${plus('select:'+other(),t('إرسال طلب تجريبي','Send demo request'))}
 ${link('revise',t('تعديل إجاباتي','Edit answers'),'pencil')}`
}
function waiting(){
 const s=model.db.selections[model.pending]
 const due=`<small>${t('آخر موعد للرد','Reply by')} · ${date(s.expiresAt)}</small>`
 if(model.screen==='reply'){
   const applicant=person(s.from)
   return `${chip(t('محاكاة دور الطرف الآخر','Simulating the other person'),'user-round','peach')}
   ${heading(t('هل تقبل طلب التعارف؟','Accept this introduction?'))}
   ${due}
   ${details(t('الملف التجريبي','Sample profile'),profile(applicant,compare(applicant,person(s.to)),false))}
   ${btn('accept',t('قبول','Accept'),'check')+btn('decline',t('اعتذار','Decline'),'x','secondary')+goBack('waiting')}`
 }
 return `${mark('hourglass')+heading(t('أُرسل الطلب التجريبي','Demo request sent'))}${due}
 ${plus('reply',t('الرد بدور الطرف الآخر','Reply as the other person'),'user-round')}
 ${details(t('مهلة الرد','Response window'),`<p>${t('تتوقف الترشيحات للطرفين حتى الرد أو مرور خمسة أيام. بعد الاعتذار أو انتهاء المهلة تعود الترشيحات.','Matching pauses for both people until a reply or five days pass. A decline or expiry reopens matching.')}</p>`)}
 ${link('expire',t('محاكاة انتهاء المهلة','Simulate expiry'),'calendar-clock')}`
}
const envFor=c=>{
 const a=person(c.a), b=person(c.b)
 return {a,b,questions,match:compare(a,b),topic,ask,answer,section,bars}
}
const stageNames=()=>({
 conversation:t('جلسة اختيارية','Optional session'),decision:t('قراركما','Your decision'),
 meet:t('لقاء الأسرتين','Families meet'),record:t('تسجيل الخطبة','Record engagement')
})
const deadlines={conversation:7,decision:3,meet:30}
function setStage(c,stage){
 c.stage=stage
 c.stages[stage]=now()
 if(stage!=='record') c.due=c.stages[stage]+deadlines[stage]*day
}
function beginSession(c){
 // Keep both participants anonymous until they agree to meet.
 model.after={
   caseId:c.id,
   person:{id:c.a,name:bi('أنت','You')},
   partner:{id:c.b,name:bi('الطرف الآخر','Partner')},
   topics:envFor(c).match.discuss.map(k=>subjects[k])
 }
}
function tracker(){
 const c=current(), stages=stageNames(), idx=Object.keys(stages).indexOf(c.stage)
 if(c.stage==='conversation')return After.render(model.after)
 const progress=`<div class="tinySteps" aria-hidden="true">${Object.keys(stages).map((s,i)=>`<i class="${i<=idx?'on':''}"></i>`).join('')}</div>`
 const due=`<small>${icon('calendar-clock',17)} ${c.due<now()?t('تجاوز الموعد','Overdue'):t('بحلول','By')} ${date(c.due)}</small>`
 if(c.stage==='decision'){
   const advice=c.recommendations[1]
   const summary=advice?`<article class="plan"><small>${t('توصية المستشارة الأسرية','Adviser recommendation')}</small>
     <h2>${[t('المتابعة','Proceed'),t('المتابعة بعد مناقشة بعض النقاط','Proceed with points to resolve'),t('لا أنصح بالمتابعة','Not recommended')][advice.value]}</h2>
     <p>${labels(advice.topics)}</p></article>`:''
   return `${progress}
   ${chip(c.decisions.a?t('محاكاة قرار الطرف الآخر','Simulating the other person'):t('دورك','Your turn'),'user-round','peach')}
   ${heading(t('هل ترغب في لقاء الأسرتين؟','Would you like the families to meet?'))}
   ${due}
   ${summary}
   <small>${t('تظهر الأسماء بموافقتكما معًا.','Names appear when both agree.')}</small>
   ${plus('proceed',t('أوافق','I agree'),'check')}
   ${btn('stop',t('إنهاء التعارف','End introduction'),'x','secondary')}
   ${link('advisor',t('عرض المستشارة الخاص','Private adviser view'),'headset')}`
 }
 if(!['meet','record'].includes(c.stage)||!c.decisions.a||!c.decisions.b)return ''
 return `${progress}
 ${heading(stages[c.stage])}
 ${due}
 <img class="inset" src="${art.premium}" alt="">
 ${chip(t('وافق الطرفان','Both agreed'),'circle-check','sage')}
 <h2>${local(demoName(me()))} · <bdi>${local(partnerName(person(c.b)))}</bdi></h2>
 ${c.stage==='meet'?plus('met',t('تأكيد لقاء الأسرتين','Confirm families have met'),'users-round'):plus('advisor',t('تسجيل الخطبة بدور المستشارة','Record engagement as adviser'),'headset')}
 ${link('stop',t('إنهاء التعارف','End introduction'),'door-open')}`
}
// The simulated case uses the same preference percentage as its detail view.
function sampleAlignment(c){
 return `<span class="sampleAlignment">${t('تقارب التفضيلات','Preference alignment')} ${score(envFor(c).match.mutual)}</span>`
}
function caseList(){
 const c=current()
 return `${chip(t('المستشارة الأسرية · نورة','Family adviser · Noura'),'headset','sage')}
 ${heading(t('حالاتي','My cases'))}
 ${cta('advisor','clipboard-list',t('حالة تجريبية','Sample case')+' · '+escape(c.id),stageNames()[c.stage]+' · '+date(c.due)+sampleAlignment(c))}
 ${goBack('tracker',t('العودة للمشارك','Back to participant'))}`
}
function record(c){
 if(c.stage!=='record'||c.khutbaAt!=null)return
 const a=model.after
 if(!a||a.caseId!==c.id||(!a.skipped&&a.sessionsCompleted!==1))return
 c.khutbaAt=now()
 c.stage='engaged'
 a.person.name=demoName(me())
 a.partner.name=partnerName(person(c.b))
 // A reload restores these as distinct objects.
 a.me.name=a.person.name
 a.participants=[a.person,a.partner]
 model.process='engagement'
 initializeEngagement(c,'matching')
 model.screen='engagement'
}
function resolution(){
 const cooling=me().state==='cooling', stopped=model.screen==='cooling'
 return `${mark(cooling?'hourglass':'door-open')}
 ${heading(cooling?t('انتهت الحالة','Case closed'):stopped?t('يمكنك البدء من جديد','You can start again'):model.expired?t('انتهت مهلة الطلب','Request expired'):t('لم يكتمل الطلب','Introduction declined'))}
 ${cooling?`<p>${t('يمكنك المتابعة من','You can continue on')} ${date(me().coolingUntil)}</p>${plus('wait7',t('محاكاة مرور سبعة أيام','Simulate seven days'))}`:plus('returnSet',t('العودة إلى الترشيحات','Return to introductions'))}
 ${known()&&!cooling?link('anotherName',t('إدخال اسم آخر','Enter another name'),'pencil'):''}`
}
