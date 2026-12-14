import {ui,t,name,escape,btn,submit,chip,note,radio,check} from './ui.js'

const titles=()=>({
 loan:t('قرض الزواج الميسّر في أبوظبي','Abu Dhabi facilitated marriage loan'),
 grant:t('منحة الزواج الاتحادية','Federal marriage grant')
})
const outcomes=()=>({
 positive:t('ترى المستشارة الأسرية أن الزواج يُرجّح أن ينجح.','The facilitator believes this marriage is likely to work.'),
 negative:t('ترى المستشارة الأسرية أن الزواج يُرجّح ألّا ينجح.','The facilitator believes this marriage is unlikely to work.'),
 uncertain:t('ترى المستشارة الأسرية أن المعلومات لا تكفي لإبداء رأي.','The facilitator has insufficient information to offer an opinion.')
})
const title=()=>t('رأي المستشارة الأسرية الاستشاري','Facilitator’s advisory opinion')
const context=()=>t('محاكاة لرأي مهني يحتمل الخطأ. لا توجد درجة للتوافق أو ضمان للنتيجة. قرار الزواج لكما وحدكما، ولا يؤثر الرأي في استحقاق أي دعم مالي.','This simulated professional opinion may be wrong. It gives no compatibility score or guarantee. Both of you decide whether to marry. The opinion has no effect on financial eligibility.')
const proposed=()=>t('هذا مقترح تجريبي دون اعتماد حكومي. وِفاق ليس متطلّبًا معتمدًا لأيّ من البرنامجين. لا نُرسل أي تقرير إلى جهة خارجية.','This pilot proposal has no government endorsement. Neither programme requires a Wifaq report in this demo. No report is sent to any organisation.')
function issued(iso){
 const date=new Date(iso)
 if(!Number.isFinite(date.getTime()))return ''
 return new Intl.DateTimeFormat(t('ar-AE','en-GB'),{timeZone:'Asia/Dubai',dateStyle:'long',timeStyle:'short'}).format(date)
}
function reportText(report){
 return `<div class="opinion">
 <small>${t('المستشارة الأسرية','Facilitator')} · ${name(report.author)}${report.issuedAt?' · '+issued(report.issuedAt)+' · '+t('توقيت الإمارات','UAE time'):''}</small>
 <h3>${outcomes()[report.outlook]}</h3>
 <b>${t('أسباب هذا الرأي','Reasons for this opinion')}</b>
 <ol>${report.reasons.map(reason=>`<li><bdi dir="auto">${escape(reason)}</bdi></li>`).join('')}</ol>
 </div>`
}

export function reportForStaff(c){
 if(c.closed||!c.sessionsCompleted)return ''
 return `<article class="plan">
 <h3>${title()}</h3>
 ${c.report?reportText(c.report):`<p>${t('يمكنك كتابة رأي استشاري بعد الجلسة بالاستناد إلى ما نوقش مع الطرفين فقط.','After a joint session you can give an advisory opinion based only on what both participants discussed together.')}</p>`}
 <small>${context()}</small>
 ${btn('writeReport:'+c.id,c.report?t('تحرير نسخة جديدة','Write a replacement'):t('كتابة الرأي والأسباب','Write opinion and reasons'),'pencil','secondary')}
 </article>`
}

export function writeReport(s,id){
 const current=s.cases.find(c=>c.id===id)
 const draft=ui.reportDraft
 return `<p>${current.participants.map(name).join(' · ')}</p>
 ${note(t('هذه محاكاة. اكتب رأيك بنفسك استنادًا إلى الحوار المشترك فقط. لا تُدرج إجابات خاصة أو ملاحظات أو محادثات فردية.','Demo only. Give your own judgment based solely on the shared conversation. Exclude private answers, notes and individual sessions.'),'lock-keyhole','peach')}
 <form data-form="report" data-key="${id}"><fieldset><legend>${t('ما رأيك المهني؟','What is your professional opinion?')}</legend>
 <div class="stack">${Object.entries(outcomes()).map(([key,label])=>radio('outlook',key,label,draft?.outlook===key)).join('')}</div>
 </fieldset>
 <label class="field">${t('الأسباب','Reasons')}<textarea name="reasons" rows="5" dir="auto">${escape(draft?.reasons.join('\n')??current.report?.reasons.join('\n')??'')}</textarea>
 <small>${t('من سبب واحد إلى خمسة. اكتب كل سبب في سطر مستقل، حتى ٥٠٠ حرف للسبب.','Give one to five reasons, one per line, up to 500 characters each.')}</small></label>
 ${submit(t('معاينة التقرير','Preview report'),'clipboard-check')}</form>`
}

export function previewReport(s,draft){
 const c=s.cases.find(c=>c.id===draft.caseId)
 return `<p>${c.participants.map(name).join(' · ')}</p>
 ${reportText({...draft,author:s.me})}
 <small>${context()}</small>
 ${note(t('يظهر هذا التقرير لك وللطرفين فقط. يستلزم تنزيل نسخة لأيّ من البرنامجين إذن الطرفين لهذه النسخة. أيّ تعديل يلغي الأذونات السابقة.','Only you and the two participants will see this report. Downloads require both participants’ permission for the chosen programme and version. A replacement resets prior permissions.'),'shield-check')}
 <form data-form="publishReport">
 ${check('sharedOnly',t('أؤكد أن الأسباب مستمدة من الحوار المشترك وحده ولا تتضمّن إجابات أو ملاحظات خاصة.','I confirm that my reasons use only the shared conversation and exclude private answers and notes.'))}
 ${submit(t('نشر التقرير للطرفين','Publish to both participants'),'check')}
 ${btn('writeReport:'+draft.caseId,t('العودة للتعديل','Back to edit'),'pencil','secondary')}</form>`
}

export function participantReport(s){
 const r=s.report
 if(!r)return ''
 return `<section class="report">
 <div>${chip(t('تقرير تجريبي','Demo report'),'clipboard-check','peach')}</div>
 <h2>${title()}</h2>
 ${reportText(r)}
 <p>${context()}</p>
 <h3>${t('أذونات تنزيل التقرير','Download permissions')}</h3>
 <p>${t('لكلّ برنامج إذن منفصل. بعد موافقتكما على النسخة نفسها، يمكن لكل طرف تنزيل ملف باسميكما والرأي وأسبابه واسم المستشارة الأسرية والتاريخ. يمكنك إلغاء إذنك في أي وقت، لكن لا يمكن استرجاع النسخ المنزّلة.','Choose separately for each programme. Once you both allow the same version, either of you can save a file with both names, the opinion, reasons, author and date. Revoking permission stops new downloads. Existing copies remain.')}</p>
 <small>${proposed()}</small>
 ${Object.entries(titles()).map(([target,label])=>{
   const mine=r.approvedFor.includes(target)
   const ready=mine&&r.releasedFor.includes(target)
   return `<article class="reportOption">
    <h4>${label}</h4>
    <small>${ready?t('موافقة الطرفين مكتملة','Both permissions received'):mine?t('تم تسجيل إذنك وحده','Your permission recorded · awaiting agreement'):t('لم تمنح إذنك','You have not given permission')}</small>
    ${ready?btn('downloadReport:'+target,t('تنزيل نسخة محلية للطباعة','Download printable HTML'),'save'):''}
    ${btn((mine?'revokeReport:':'allowReport:')+target,mine?t('إلغاء إذني','Revoke my permission'):t('أسمح بتنزيل هذه النسخة','Allow this version to be downloaded'),mine?'x':'check','secondary')}
   </article>`
 }).join('')}
 </section>`
}

// Restrict each local export to the named destination and jointly approved revision.
// Recheck the latest state on each click, even while a stale page still shows a button.
export function exportReport(s,target,revision){
 const r=s.report
 if(!['loan','grant'].includes(target)||s.closed||s.me.role!=='participant'||!r||
    r.revision!==revision||!r.approvedFor.includes(target)||!r.releasedFor.includes(target))return false
 const text=`<!doctype html>
 <html lang="${ui.lang}" dir="${t('rtl','ltr')}">
 <meta charset="utf-8">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
 <meta name="viewport" content="width=device-width,initial-scale=1">
 <title>${t('وِفاق','Wifaq')} · ${title()}</title>
 <style>
 @page{size:A4;margin:20mm}*{box-sizing:border-box}
 body{font:17px/1.7 system-ui,Arial,sans-serif;color:#372439;overflow-wrap:anywhere;max-width:760px;margin:3em auto;padding:0 1.4em}
 header{font-weight:650;color:#6d4069;border-bottom:2px solid currentColor;padding-bottom:.8em}
 h1,h3{line-height:1.4;break-after:avoid}h1{font-size:1.7em}
 .opinion{border-block:1px solid #a38aa2;padding-block:1.2em;margin-block:1.5em}
 ol{padding-inline-start:1.6em;margin-bottom:0}li{margin-bottom:.5em;break-inside:avoid}
 small,footer{font-size:.9em;color:#59455a}
 @media print{body{font-size:11.5pt;margin:0;padding:0;max-width:none}}
 </style>
 <header>${t('وِفاق · نسخة تجريبية خاصة','Wifaq · Private demonstration copy')}</header>
 <main>
 <h1>${title()}</h1>
 <p>${t('الوجهة المقترحة','Proposed destination')} · <b>${titles()[target]}</b></p>
 <p>${t('الطرفان','Participants')} · ${s.participants.map(name).join(' · ')}</p>
 ${reportText(r)}
 </main>
 <footer><p>${context()}</p><p>${proposed()}</p></footer>
 </html>`
 const url=URL.createObjectURL(new Blob([text],{type:'text/html;charset=utf-8'}))
 const link=document.createElement('a')
 link.href=url
 link.download='Wifaq-'+target+'-'+ui.lang+'.html'
 document.body.append(link)
 link.click()
 link.remove()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
 return true
}
