const compare=(a,b)=>Matching.compare(questions,a,b)
const score=x=>`<bdi>${x.toFixed(1)}%</bdi>`
const labels=ks=>ks.map(topic).join(t('، ', ', '))
const agreements=r=>`<div class="metaRow">${r.agreements.map(k=>chip(topic(k),'check','sage')).join('')}</div>`
function bars(r){
 return `<div class="scores">${Object.entries(r.topics).map(([key,x])=>`<div><div class="split"><b>${topic(key)}</b><bdi>${Math.round(x*100)}%</bdi></div><progress aria-label="${topic(key)}" value="${x}" max="1"></progress></div>`).join('')}</div>`
}
const blurb=()=>t('النسبة تعبّر عن تقارب التفضيلات فقط. قرار الزواج لكما.','This score compares preferences only. The decision to marry is yours.')
const about=p=>`${p.age} · ${city(p)}`
function publicDetails(p){
 // Only public descriptors and shared topics. Never include custom text or private answers here.
 const summary=['q1','q2','q3','q4','q5','q6'].map(id=>questions.find(q=>q.id===id)).filter(q=>typeof p.answers[q.id]==='number')
 const titles={q1:t('الحالة الاجتماعية','Marital history'),q2:t('الأبناء','Children'),q3:t('المؤهّل','Education'),q4:t('قطاع العمل','Sector'),q5:t('ساعات العمل','Schedule'),q6:t('التدخين','Smoking')}
 return '<div>'+row(t('العمر والإمارة','Age and emirate'),about(p))+summary.map(q=>row(titles[q.id],answer(q,p))).join('')+row(t('حضور ممثّل الأسرة','Family representative'),p.familyRep?t('نعم','Yes'):t('لا','No'))+'</div>'
}
function profile(p,r,selectable=true){
 return `<div class="split"><h3>${about(p)}</h3><b class="percent">${score(r.mutual)}</b></div>
 ${agreements(r)}
 <div class="plan"><b>${t('موضوعان للنقاش','Topics to discuss')}</b><p>${labels(r.discuss)}</p></div>
 ${details(t('نبذة عن الشخص','Profile details'),publicDetails(p))}
 ${details(t('التقارب حسب الموضوع','Alignment by topic'),bars(r))}
 <small>${blurb()}</small>${selectable?plus('select:'+p.id,t('اختيار هذا الترشيح','Choose this introduction')):''}`
}
function matchCard(p){
 const r=compare(me(),p), saved=me().saved.includes(p.id)
 return `<article class="match">
 <div class="split"><div><small>${t('شخصية خيالية','Sample profile')}</small><h2>${about(p)}</h2></div>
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
 return `<div class="split"><h1>${model.saved?t('المحفوظات','Saved'):t('ترشيحاتك','Your introductions')}</h1>${link('saves',model.saved?t('الترشيحات','Matches'):t('المحفوظات','Saved')+' · '+saved.length,'bookmark')}</div>
 <small>${blurb()}</small>
 ${p.reviewRequired?note(t('يلزم مراجعة المستشارة الأسرية قبل الاختيار.','An adviser review is required before selection.'))+btn('clearReview',t('محاكاة موافقة المستشارة','Simulate adviser clearance'),'headset'):''}
 <div class="stack">${list.map(k=>matchCard(person(k))).join('')||note(model.saved?t('لا ترشيحات محفوظة متاحة حاليًا.','No saved introductions available.'):t('لا توجد ترشيحات متاحة حاليًا.','No introductions available right now.'))}</div>
 ${model.saved?goBack('saves'):btn('refresh',t('مجموعة جديدة','New set')+' · '+ (2-p.refreshes)+'/2','refresh-cw','secondary',p.refreshes>=2?'disabled':'')}
 ${details(t('كيف نختار الترشيحات؟','How are introductions chosen?'),`<p>${t('نعرض حتى خمسة ترشيحات خيالية بنسبة تقارب متبادل لا تقل عن 70٪. نستخدم معايير الطرفين وقد نضيف شخصيات تجريبية إذا قلّ العدد.','Up to five fictional profiles meet both people’s preferences and reach 70% mutual alignment. The demo can generate additional sample profiles when needed.')}</p><p>${t('تتجدّد القائمة أسبوعيًا ويمكن استبدالها مرتين في الأسبوع. يمكنك حفظ عشرة ترشيحات. لا يتكرّر الترشيح غير المحفوظ قبل 90 يومًا.','Sets change weekly with two extra refreshes. You can save ten. Unsaved profiles stay out of new sets for 90 days.')}</p>`)}
 ${link('revise',t('تعديل إجاباتي','Edit answers'),'pencil')}`
}
function named(){
 return `${mark('users-round')+heading(t('طلب تعارف مع ','Introduction to ')+'<bdi>'+escape(model.first)+'</bdi>')}
 ${note(t('سنحاكي دعوة هذا الشخص بعد إكمال استبيانه بشكل مستقل.','We’ll simulate an invitation to this person using their independently completed sample questionnaire.'),'shield-check','sage')}
 ${plus('select:'+other(),t('إرسال طلب تجريبي','Send demo request'))}
 ${details(t('ماذا يحدث بعد القبول؟','What happens after acceptance?'),`<p>${t('تراجع المستشارة الأسرية الاستبيانين على انفراد وتبدأ بجلسة منفصلة لكل طرف.','Your adviser reviews both questionnaires privately and starts with a separate call for each person.')}</p>`)}
 ${link('revise',t('تعديل إجاباتي','Edit answers'),'pencil')}`
}
function waiting(){
 const s=model.db.selections[model.pending]
 const due=`<p>${t('آخر موعد للرد','Reply by')} · ${date(s.expiresAt)}</p>`
 const rules=fold(`<p>${t('يبقى الطرفان خارج الترشيحات خمسة أيام على الأكثر. بعد الرفض أو انتهاء المهلة يمكن لكل طرف البدء من جديد.','Both people are unavailable for other introductions for up to five days. A decline or expiry frees both people.')}</p>`)
 if(model.screen==='reply'){
   const applicant=person(s.from)
   return `${chip(t('محاكاة دور الطرف الآخر','Simulating the other person'),'user-round','peach')}
   ${heading(t('هل تقبل طلب التعارف؟','Accept this introduction?'))}
   ${profile(applicant,compare(applicant,person(s.to)),false)}${due}
   ${btn('accept',t('قبول','Accept'),'check')+btn('decline',t('اعتذار','Decline'),'x','secondary')+goBack('waiting')}`
 }
 return `${mark('hourglass')+heading(t('أُرسل الطلب التجريبي','Demo request sent'))}${due}
 ${plus('reply',t('جرّب الرد بدور الطرف الآخر','Respond as the other person'),'user-round')}
 ${rules}${link('expire',t('محاكاة انتهاء المهلة','Simulate expiry'),'calendar-clock')}`
}
const envFor=c=>{
 const a=person(c.a), b=person(c.b)
 return {a,b,questions,match:compare(a,b),topic,ask,answer,section,bars}
}
const stageNames=()=>({
 round1:t('لقاءان منفصلان','Individual sessions'),decision1:t('القرار الأول','First decision'),
 round2:t('اللقاء المشترك','Joint session'),decision2:t('القرار الثاني','Second decision'),meet:t('لقاء الأسرتين','Family meeting'),record:t('تسجيل الخِطبة','Record engagement')
})
const deadlines={round1:7,decision1:3,round2:7,decision2:3,meet:30}
const which=c=>c.stage==='round2'||c.stage==='decision2'?2:1
function setStage(c,stage){
 c.stage=stage
 c.stages[stage]=now()
 if(stage!=='record') c.due=now()+deadlines[stage]*day
}
function tracker(){
 const c=current(), idx=Object.keys(stageNames()).indexOf(c.stage)
 const title=stageNames()[c.stage]
 const remaining=Object.entries(stageNames()).map(([s,label],i)=>row(label,i<idx?icon('check'):s===c.stage?date(c.due):s==='record'?'—':deadlines[s]+t(' أيام',' days'))).join('')
 let content=''
 if(c.stage==='round1'||c.stage==='round2'){
   const joint=c.stage==='round2', second=c.sessions.length===1
   const label=joint?t('الطرفان والأسرتان والمستشارة الأسرية','Both sides, families and the adviser'):second?t('محاكاة لقاء الطرف الآخر مع المستشارة','Simulate the other person’s private session'):t('لقاؤك الخاص مع المستشارة الأسرية','Your private session with the adviser')
   content=`<article class="highlight"><b>${label}</b><small>${joint?t('60 دقيقة','60 minutes'):t('45 دقيقة','45 minutes')}</small></article>
   ${plus('join',joint||!second?t('دخول المكالمة التجريبية','Join demo call'):t('تجربة اللقاء الثاني','Simulate second call'),'phone')}`
 }else if(c.stage.startsWith('decision')){
   const round=which(c), advice=c.recommendations[round], second=!!c.decisions[round]?.a
   content=advice?`${chip(second?t('محاكاة قرار الطرف الآخر','Simulating the other person'):t('قرارك','Your decision'),'user-round','peach')}
   <div class="plan"><small>${t('توصية المستشارة الأسرية','Adviser recommendation')}</small>
   <h2>${[t('المتابعة','Proceed'),t('المتابعة بعد مناقشة بعض النقاط','Proceed with points to resolve'),t('لا أنصح بالمتابعة','Not recommended')][advice.value]}</h2>
   ${details(t('المواضيع','Topics'),'<p>'+labels(advice.topics)+'</p>')}</div>
   <p>${t('التوصية استشارية. تتطلّب المتابعة موافقة الطرفين.','The advice is optional. Both people must agree to continue.')}</p>
   ${plus('proceed',t('متابعة','Proceed'),'check')}
   ${btn('stop',t('توقّف','Stop'),'x','secondary')}`:
   `${note(t('حان دور المستشارة لمراجعة اللقاء وتقديم توصيتها.','It’s the adviser’s turn to review the sessions and give a recommendation.'),'headset','sage')}
   ${plus('advisor',t('متابعة بدور المستشارة الأسرية','Continue as the adviser'))}`
 }else{
   content=`<img class="inset" src="${art.premium}" alt="">
   ${chip(t('وافق الطرفان','Both agreed'),'circle-check','sage')}
   <h2>${local(demoName(me()))} · <bdi>${local(partnerName(person(c.b)))}</bdi></h2>
   ${c.stage==='meet'?plus('met',t('تأكيد لقاء الأسرتين','Confirm families have met'),'users-round'):plus('advisor',t('تسجيل الخطبة بدور المستشارة','Record engagement as adviser'),'headset')}`
 }
 return `<div class="tinySteps" aria-hidden="true">${Object.keys(stageNames()).map((s,i)=>`<i class="${i<=idx?'on':''}"></i>`).join('')}</div>
 ${heading(title)}<small>${icon('calendar-clock',17)} ${c.due<now()?t('تجاوز الموعد','Overdue'):t('بحلول','By')} ${date(c.due)}</small>
 ${content}
 ${details(t('مسار التعرّف','Introduction timeline'),'<div>'+remaining+'</div>')}
 ${!c.stage.startsWith('decision')||!c.recommendations[which(c)]?link('stop',t('طلب إنهاء التعرّف','Stop this introduction'),'door-open'):''}`
}
const timeLabel=()=>new Date(Math.max(0,Date.now()-model.call.start)).toISOString().slice(11,19)
function callView(){
 const id=model.call.id,joint=id==='joint'
 const guests=joint?[t('الطرف الأول','First participant'),t('الطرف الثاني','Second participant'),t('ممثّلا الأسرتين','Family representatives')]:
 [id==='a'?t('أنت','You'):t('الطرف الآخر','Other participant'),...(person(current()[id]).familyRep?[t('ممثّل الأسرة','Family representative')]:[])]
 guests.push(t('المستشارة نورة','Noura · Adviser'))
 return `${chip(t('محاكاة دون صوت أو تسجيل','Simulation · No audio or recording'),'mic-off','peach')}
 ${heading(joint?t('الحوار المشترك','Joint conversation'):t('حوار فردي','Individual conversation'))}
 <div id="timer" dir="ltr">${timeLabel()}</div>
 <div class="guests">${guests.map((x,i)=>`<div><b>${icon(i===guests.length-1?'headset':'user-round',26)}</b><strong>${x}</strong></div>`).join('')}</div>
 ${btn('end',t('إنهاء الجلسة التجريبية','Finish demo session'),'phone-off','primary')}
 ${fold(`<p>${t('لا تذكر أسماء أو أرقامًا. في النسخة المقترحة يُكتم الصوت ويُنبّه المستشار عند ذكرها. هذه الخاصية غير مفعّلة في العرض.','Please omit names and phone numbers. Muting and adviser alerts for spoken identifiers are planned and inactive in this demo.')}</p>`)}
 ${link('stop',t('طلب الإنهاء على انفراد','Stop privately'),'lock-keyhole')}`
}
function caseList(){
 const c=current()
 return `${chip(t('المستشارة الأسرية · نورة','Family adviser · Noura'),'headset','sage')}
 ${heading(t('الحالات المسندة إليّ','My cases'))}
 ${cta('advisor','clipboard-list',t('حالة تجريبية','Sample case')+' · '+c.id,stageNames()[c.stage]+' · '+date(c.due))}
 ${goBack('tracker',t('العودة للمشارك','Back to participant'))}`
}
function record(c){
 if(c.stage!=='record'||c.khutbaAt)return
 c.khutbaAt=now()
 c.stage='engaged'
 model.after={caseId:c.id,person:{id:c.a,name:demoName(me())},partner:{id:c.b,name:partnerName(person(c.b))},topics:envFor(c).match.discuss.map(k=>subjects[k])}
 model.screen='after'
}
function resolution(){
 const cooling=me().state==='cooling', stopped=model.screen==='cooling'
 return `${mark(cooling?'hourglass':'door-open')}
 ${heading(cooling?t('انتهت الحالة','Case closed'):stopped?t('يمكنك البدء من جديد','You can start again'):model.expired?t('انتهت مهلة الطلب','Request expired'):t('لم يكتمل الطلب','Introduction declined'))}
 ${cooling?`<p>${t('يمكنك المتابعة من','You can continue on')} ${date(me().coolingUntil)}</p>${plus('wait7',t('محاكاة مرور سبعة أيام','Simulate seven days'))}`:plus('returnSet',t('العودة إلى الترشيحات','Return to introductions'))}
 ${known()&&!cooling?link('anotherName',t('إدخال اسم آخر','Enter another name'),'pencil'):''}`
}
