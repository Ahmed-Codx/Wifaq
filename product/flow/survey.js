// Anonymous aggregate opinion survey, separate from the private questionnaire.
let surveyTotals=null,surveyFailed=false,surveyBusy=false
function validSurvey(s,invited=false){
 return s&&Number.isSafeInteger(s.responses)&&s.responses>=0&&['enjoyment','community','overall'].every(k=>s.responses<(invited?3:1)?s[k]===null:Number.isFinite(s[k])&&s[k]>=1&&s[k]<=10)
}
async function surveyRequest(payload){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000)
 try{
  const options={cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal}
  if(payload)Object.assign(options,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
  const response=await fetch('/api/survey',options)
  if(!response.ok)throw Error('Survey unavailable')
  const data=await response.json()
  if(!validSurvey(data))throw Error('Invalid survey')
  surveyTotals=data
  surveyFailed=false
 }finally{clearTimeout(timeout)}
}
function surveyImpact(invited=false){
 const saved=milestone.survey
 const data=invited?totals?.invited:onlineDemo?surveyTotals:saved?{responses:1,enjoyment:saved.enjoyment,community:saved.community,overall:(saved.enjoyment+saved.community)/2}:{responses:0,enjoyment:null,community:null,overall:null}
 const number=n=>new Intl.NumberFormat(t('ar-AE','en'),{maximumFractionDigits:1}).format(n)
 const score=k=>Number.isFinite(data?.[k])?number(data[k]):'—'
 const status=(invited?countingFailed:surveyFailed)?t('تعذّر تحديث الاستبيان','Survey update unavailable'):
  !data?t('جارٍ تحديث الآراء','Updating ratings'):
  data.responses?t('عدد التقييمات '+number(data.responses),number(data.responses)+(data.responses===1?' response':' responses')):
  t('لم تصل تقييمات بعد','No ratings yet')
 return `<div class="surveyImpact">
 <div class="surveyHeadline"><span>${icon('message-circle',20)}<b>${invited?t('تقييم المشاركين','Participant rating'):t('تقييم التجربة','Demo rating')}</b></span><strong><bdi>${score('overall')} <small>/ 10</small></bdi></strong></div>
 <small>${status}${invited&&data?.responses<3?t(' · يظهر المتوسط بعد ٣ تقييمات',' · Average after 3 responses'):''}</small>
 <details><summary>${t('تفاصيل التقييم','Rating breakdown')}</summary>
 <div class="ratingRow"><span>${t('الإعجاب بالمنصة','Liked the platform')}</span><bdi>${score('enjoyment')} / 10</bdi></div>
 <div class="ratingRow"><span>${t('ملاءمتها لمجتمعنا','Fit for our community')}</span><bdi>${score('community')} / 10</bdi></div>
 <small>${invited?t('نحتسب من فتح التقرير النهائي، حتى إن لم يقيّم التجربة. يُحسب آخر تقييم لكل مشارك، بوزن متساوٍ للسؤالين.','The final step counts people who opened their final report, even if they skipped the survey. Each person’s latest rating counts once. Both questions carry equal weight.'):t('متوسط السؤالين بالتساوي. رأي واحد لكل متصفّح أتمّ التجربة.','Both questions carry equal weight. Each browser that finished the demo can rate it once.')}</small>
 </details></div>`
}
function ratingQuestion(key,label){
 const value=model.surveyDraft?.[key]??milestone.survey?.[key]
 return `<fieldset class="ratingQuestion"><legend>${label}</legend><div class="ratingScale">${Array.from({length:10},(_,i)=>`<label><input type="radio" name="${key}" value="${i+1}" required ${Number(value)===i+1?'checked':''}><span>${i+1}</span></label>`).join('')}</div><small class="scaleEnds"><span>${t('1 · إطلاقًا','1 · Not at all')}</span><span>${t('10 · كثيرًا','10 · Very much')}</span></small></fieldset>`
}
function finishScreen(){
 const thanks=!model.presenting&&milestone.survey&&!model.editSurvey
 return `${chip(t('اكتملت التجربة','Journey complete'),'circle-check','sage')}
 ${heading(t('شكرًا لتجربة وِفاق','Thank you for trying Wifaq'))}
 ${model.after?.closed?'':thanks?note(t('شكرًا. حُفظ تقييمك.','Thank you. Your rating is saved.'),'check','sage'):
 `<form data-form="survey" class="opinionForm">
 ${ratingQuestion('enjoyment',t('كم أعجبتك منصة وِفاق؟','How much did you like Wifaq?'))}
 ${ratingQuestion('community',t('إلى أي مدى تعتقد أنها تناسب مجتمعنا؟','How well do you think it would work in our community?'))}
 <small>${t('اختياري · ننشر المتوسط فقط، دون اسمك أو إجابات الاستبيان الخاص.','Optional · Only averages are public. Your name and private questionnaire answers are excluded.')}</small>
 ${model.presenting?'<small>'+t('معاينة فقط · عد إلى رحلتك لإرسال تقييم حقيقي.','Preview only · Return to your journey to send a rating.')+'</small>':submit(t('إرسال التقييم','Send rating'),'check')}
 <p id="surveyError" role="status">${model.surveyError?escape(model.surveyError):''}</p>
 </form>`}
 ${btn('home',t('العودة للرئيسية','Back to home'),'home',thanks?'primary':'secondary')}
 ${!model.after?.closed?goBack(current()?.engagement?'engagement':'after',t('العودة لخطّتي','Back to my plan')):''}`
}
async function submitSurvey(data){
 if(model.presenting||surveyBusy||model.screen!=='finish'||!milestone.complete||model.after?.closed)return
 const enjoyment=Number(data.enjoyment),community=Number(data.community)
 if(![enjoyment,community].every(n=>Number.isInteger(n)&&n>=1&&n<=10))return
 model.surveyDraft={enjoyment,community};model.surveyError=''
 surveyBusy=true
 const button=$('[data-form=survey] button[type=submit]')
 if(button){button.disabled=true;button.querySelector('span').textContent=t('جارٍ الحفظ…','Saving…')}
 try{
  if(onlineDemo){
   // Register and complete first if an earlier network interruption left a pending milestone.
   await countsRequest('register');milestone.registered=true
   await countsRequest('complete');milestone.completed=true
   await surveyRequest({id:milestone.id,enjoyment,community})
  }
  milestone.survey={enjoyment,community}
  saveMilestone()
  model.editSurvey=false
 }catch{
  model.surveyError=t('تعذّر الحفظ. اختياراتك محفوظة هنا، حاول مجددًا.','Could not save. Your choices are kept here. Please try again.')
 }finally{
  surveyBusy=false;storeState()
  if(model.screen==='finish')show(true)
 }
}
