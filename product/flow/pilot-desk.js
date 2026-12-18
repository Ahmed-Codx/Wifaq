// The desk exists only for the current authorized adviser case, in memory.
let desk=null
const kindLabel=kind=>({
 agree:t('Matching choices','اختيارات متطابقة'),minor:t('Small differences','اختلافات بسيطة'),differ:t('Differences to explore','اختلافات للاستعراض'),
 clarify:t('Clarify','للاستيضاح'),private:t('Private disclosure','إفصاح خاص'),context:t('Background','خلفية')
})[kind]
function resetDesk(){
 detachSpeech()
 desk=null
}
function prepareDesk(c){
 if(desk?.id===c.id&&desk.epoch===c.active&&desk.lang===lang&&desk.topic===c.topic&&desk.complete===c.members.every(m=>m.submitted))return
 const same=desk?.id===c.id&&desk.epoch===c.active
 const previous=same?desk:null
 if(!same)resetDesk()
 const en=adviserGuide(catalog,c.members,'en'),ar=adviserGuide(catalog,c.members,'ar')
 const all=lang==='ar'?ar:en
 const rows=all.filter(r=>r.prompt)
 const model=sessionModel(catalog,en,ar)
 const ranking=new Map(c.topic?model.rank(c.topic):[])
 rows.sort((a,b)=>(ranking.get(b.id)||0)-(ranking.get(a.id)||0)||(a.score??101)-(b.score??101))
 const selection=previous?.topic===c.topic?previous.selected:rows[0]?.id
 desk={id:c.id,epoch:c.active,lang,topic:c.topic,complete:c.members.every(m=>m.submitted),rows,all,model,
   selected:selection||rows[0]?.id,filter:previous?.topic===c.topic?previous.filter:'all',section:previous?.topic===c.topic?previous.section:'',
   report:previous?.report||'',topicDraft:previous?.topic===c.topic?previous.topicDraft:c.topic,
   spoken:previous?.topic===c.topic?previous.spoken:{},relevant:previous?.topic===c.topic?previous.relevant:null}
}
function itemMark(score){
 return score===null||score===undefined?'':String(Math.round(score*10)/10)+'/100'
}
function pairPanel(row){
 const q=catalog.find(q=>q.id===row.id)
 return `<div class="replyPair">${data.case.members.map(m=>`<div><small><bdi>${e(m.name)}</bdi></small><p dir="auto">${e(answerText(q,m.answers[row.id]))}</p></div>`).join('')}</div>`
}
function interpretation(row,pair){
 const guess=compareInterpretations(row,pair,desk.model,catalog,lang)
 if(guess.kind==='clarify')return t('No clear comparison. Ask each person to describe a concrete example.','المقارنة غير واضحة. اطلب من كل طرف مثالًا محددًا.')
 if(guess.kind==='minor')return t('Possible small difference. Check whether it matters to either person.','اختلاف بسيط محتمل. تحقّق مما إذا كان مهمًا لأيّ من الطرفين.')
 return guess.kind==='agree'?t('Possible agreement. Confirm that both mean the same thing.','اتفاق محتمل. تحقّق من أنكما تقصدان المعنى نفسه.'):t('Possible difference. Ask which parts are flexible.','اختلاف محتمل. اسأل عن الجوانب التي تقبل المرونة.')
}
function guideCard(row){
 if(!row)return `<p class="muted">${t('No matching topics. Try another filter.','لا توجد مواضيع مطابقة. جرّب تصنيفًا آخر.')}</p>`
 const pair=data.case.members.map(m=>m.answers[row.id])
 const custom=pair.some(a=>a?.value==='custom')
 return `<div class="focusCard">
   <div class="spread"><span class="tag ${row.kind}">${kindLabel(row.kind)}</span><small><bdi dir="ltr" class="itemMark">${e(itemMark(row.score))}</bdi> ${e(row.sectionLabel)}</small></div>
   <h3>${e(row.question)}</h3>${pairPanel(row)}
   ${custom?`<p class="modelNote">${t('AI suggestion','اقتراح الذكاء الاصطناعي')} · ${interpretation(row,pair)}</p>`:''}
   <div class="prompt"><small>${t('Ask the couple','اسأل الطرفين')}</small><p>${e(row.prompt)}</p></div>
   ${data.case.closed?'':`<div class="spread guideActions">${button('use-topic:'+row.id,'Use title as topic','استخدم العنوان كموضوع',true)}<small>${t('Only the title goes into the topic field.','يُنسخ العنوان فقط إلى خانة الموضوع.')}</small></div>`}
 </div>`
}
function visibleRows(){
 return desk.rows.filter(r=>(desk.filter==='all'||desk.filter===r.kind)&&(!desk.section||r.section===desk.section))
}
function guideBody(){
 const filtered=visibleRows()
 const selected=filtered.find(r=>r.id===desk.selected)||filtered[0]
 desk.selected=selected?.id
 const sections=[...new Map(desk.rows.map(r=>[r.section,r.sectionLabel]))]
 return `<div class="guideBar">${['all','agree','minor','differ','clarify'].map(kind=>`<button class="metric ${kind}" data-action="focus:${kind}" aria-pressed="${kind===desk.filter}"><b>${desk.rows.filter(r=>kind==='all'||r.kind===kind).length}</b><span>${kind==='all'?t('All topics','كل المواضيع'):kindLabel(kind)}</span></button>`).join('')}</div>
 <div class="guideFilters"><select id="sectionFilter" aria-label="${t('Area','المجال')}"><option value="">${t('All areas','جميع المجالات')}</option>${sections.map(([id,label])=>`<option value="${e(id)}" ${desk.section===id?'selected':''}>${e(label)}</option>`).join('')}</select>
 <select id="topicFilter" aria-label="${t('Question','السؤال')}" ${filtered.length?'':'disabled'}>${filtered.map(r=>`<option value="${r.id}" ${r.id===desk.selected?'selected':''}>${e(r.title)}</option>`).join('')}</select></div>
 ${guideCard(selected)}${filtered.length>1?`<div class="spread stepQuestions">${button('earlier','Previous','السابق',true)}<small>${filtered.indexOf(selected)+1} / ${filtered.length}</small>${button('later','Next topic','الموضوع التالي',true)}</div>`:''}`
}
function renderGuide(){
 if(!desk||!$('#guideBody'))return
 $('#guideBody').innerHTML=guideBody()
}
function guidePanel(c){
 if(!desk.complete)return `<section><h2>${t('Private comparison','المقارنة الخاصة')}</h2><p>${t('The guide opens once both people have submitted their answers.','يظهر الدليل بعد إرسال الطرفين لإجاباتهما.')}</p></section>`
 return `<section class="guide"><div class="eyebrow">${t('Adviser only','للمستشار فقط')}</div><h2>${t('Questionnaire insights','نتائج الاستبيان')}</h2>
 <p class="muted">${t('Each comparable question is marked out of 100. AI suggestions for written answers stay outside the score.','لكل سؤال قابل للمقارنة علامة من ١٠٠. لا تدخل اقتراحات الذكاء الاصطناعي للإجابات المكتوبة في النسبة.')}</p>
 ${desk.rows.length?'<div id="guideBody">'+guideBody()+'</div>':`<p>${t('No answers are eligible for comparison.','لا توجد إجابات مناسبة للمقارنة.')}</p>`}
 <p class="muted">${t('Health, background and private requests are excluded.','تُستثنى الصحة والخلفية الشخصية وطلبات الخصوصية.')}</p>
 ${button('compare','Compare submitted answers','مقارنة الإجابات المرسلة',true)}</section>`
}
function callSetup(c){
 return `<form data-form="session" class="card setup"><label for="sharedTopic">${t('Topic shown to both people','الموضوع الظاهر للطرفين')}</label>
 <input id="sharedTopic" name="topic" maxlength="300" required value="${e(desk.topicDraft)}" placeholder="${t('Family expectations','توقعات الأسرة')}">
 <div class="actions"><button ${!c.ready?'disabled':''}>${c.active?t('Update topic','تحديث الموضوع'):t('Start session','بدء الجلسة')}</button>
 ${c.active?button('end-session','End session','إنهاء الجلسة',true):''}</div>
 ${c.ready?'':`<p class="muted">${t('Waiting for both submissions, personal consent and each parent’s approval.','بانتظار الاستبيانين وموافقة الطرفين وإقرار كل منهما بموافقة ولي أمره.')}</p>`}</form>`
}
function adviserPanel(){
 const c=data.case
 prepareDesk(c)
 const report=!c.active&&!c.closed&&desk.complete?`<form data-form="report" class="card"><h2>${t('Shared report','التقرير المشترك')}</h2>
  <label>${t('Both people will see your text.','سيطّلع الطرفان على نصك.')}<textarea name="report" required maxlength="4000">${e(desk.report)}</textarea></label>
  <label><input type="checkbox" required>${t('I checked this report for private disclosures and consent.','راجعت التقرير للتأكد من الخصوصية والموافقة.')}</label>
  <button>${t('Issue report and finish','إصدار التقرير والإتمام')}</button></form>`:''
 return `<div class="deskSplit"><div class="deskCall">${c.active?sessionPanel():''}${!c.closed?callSetup(c):''}${c.active?'<div id="speechControls">'+speechControls()+'</div>':report}</div><div class="deskPrivate">${c.active?'<div id="liveAnalysis">'+liveAnalysis()+'</div>':''}${chemistryPanel(true)}${guidePanel(c)}</div></div>
 ${auth.isOwner&&!c.active?button('delete-case','Delete this case and its data','حذف الحالة وبياناتها',true):''}`
}
function compare(){
 if(!desk||auth.role!=='adviser'||!desk.complete)return
 view='compare'
 shell(`<div class="comparisonTop">${button('dashboard','Back to case','العودة للحالة',true)}${rtc?button('mute',rtc.muted?'Unmute':'Mute',rtc.muted?'تشغيل الميكروفون':'كتم الميكروفون',true)+button('stop-audio','Leave audio','مغادرة الصوت',true):''}</div>
 <h1>${t('Private comparison','المقارنة الخاصة')}</h1><p>${t('Only you can see this comparison. Keep private disclosures out of the shared conversation.','هذه المقارنة لك وحدك. احفظ خصوصية الإفصاحات عند الحوار المشترك.')}</p>
 ${desk.all.filter(row=>data.case.members.some(m=>m.answers?.[row.id])).map(row=>`<div class="compare"><span class="tag ${row.kind}">${kindLabel(row.kind)}</span><bdi class="itemMark" dir="ltr">${e(itemMark(row.score))}</bdi><h2>${e(row.question)}</h2>${pairPanel(row)}</div>`).join('')}`)
 window.scrollTo(0,0)
}
function guideAction(act,id){
 if(!desk||auth.role!=='adviser')return
 switch(act){
  case 'focus':desk.filter=id;desk.section='';desk.selected=null;break
  case 'earlier':case 'later':{
   const list=visibleRows(),i=list.findIndex(row=>row.id===desk.selected)
   desk.selected=list[(i+(act==='earlier'?-1:1)+list.length)%list.length]?.id;break
  }
  case 'inspect':desk.filter='all';desk.section='';desk.selected=id;break
  case 'use-topic':{
   const row=desk.rows.find(row=>row.id===id)
   if(!row||!$('#sharedTopic'))return
   desk.topicDraft=row.title
   $('#sharedTopic').value=row.title
   $('#sharedTopic').focus()
   return
  }
  default:return
 }
 renderGuide()
 if(act==='inspect')$('#guideBody')?.scrollIntoView({block:'nearest'})
}
document.addEventListener('change',event=>{
 if(!desk)return
 if(event.target.id==='sectionFilter'){desk.section=event.target.value;desk.selected=null;renderGuide();$('#sectionFilter').focus()}
 if(event.target.id==='topicFilter'){desk.selected=event.target.value;renderGuide();$('#topicFilter').focus()}
})
document.addEventListener('input',event=>{
 if(!desk)return
 if(event.target.name==='topic')desk.topicDraft=event.target.value
 if(event.target.name==='report')desk.report=event.target.value
})
