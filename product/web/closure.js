import {t,name,mark,note,radio,slotPicker,heading,btn,chip,dateTime,icon} from './ui.js'

export function withdraw(s){
 return `<p>${t('تتوقّف المكالمات والمشاركة والوصول إلى الإجابات فور التأكيد. يرى الطرف الآخر والأسرتان أن البرنامج انتهى دون الكشف عن السبب. لا يمكن التراجع عن القرار أو محو ما اطّلع عليه الآخرون.','Confirming immediately stops calls, sharing and access to answers. Your proposed spouse and families only see that the programme has ended. This cannot be reversed or undo what someone has already seen.')}</p>
 <form data-form="withdraw">
 <fieldset><legend>${t('اختر مَن تتحدّث معه على انفراد','Choose a guide for private follow-up')}</legend>
 <div class="stack">${s.exitFacilitators.map((guide,i)=>radio('facilitatorId',guide.id,name(guide)+' · '+(i===0?t('المستشارة الأسرية','Female facilitator'):t('المستشار الأسري','Male facilitator')))).join('')}</div>
 </fieldset>
 ${s.privateSlots.length?slotPicker(s.privateSlots,true):note(t('يمكنك طلب تواصل خاص الآن دون حجز موعد.','Request private contact without booking a time.'),'calendar-clock')}
 <small>${t('لا يلزم ذكر أي سبب. لا يتلقّى طلبك سوى المستشار الأسري المختار، ويشرح لك حدود السرّية قبل الجلسة. لا يؤخّر الموعد انسحابك.','You never need to give a reason. Only your chosen guide receives this request and will explain confidentiality limits first. Withdrawal takes effect now, even if your session is later.')}</small>
 <button type="submit" class="btn danger" data-confirm="withdraw">${icon('door-open')}${t('تأكيد الانسحاب','Confirm withdrawal')}</button>
 ${btn('close',t('رجوع','Go back'),'','secondary')}
 </form>`
}

const status=entry=>entry.handled?
 chip(t('اكتملت محاكاة الجلسة الخاصة','Private conversation simulated'),'circle-check','sage'):
 chip(t('بانتظار التواصل الخاص','Awaiting private contact'),'hourglass','peach')

export function closed(s){
 const r=s.exitRequest
 return `${mark('lock-keyhole')}${heading(t('انتهى البرنامج','Programme closed'),t('توقّف الوصول إلى الإجابات والمكالمات.','Answers and calls are no longer available.'))}
 ${r?`<article class="highlight">
 <h3>${t('متابعتك الخاصة','Your private follow-up')}</h3>
 <b>${name(r.guide)}</b>
 <small>${r.slot?dateTime(r.slot)+' · '+t('بتوقيت الإمارات','UAE time'):t('طلب تواصل دون موعد','Contact requested without a time')}</small>
 ${status(r)}</article>`:''}`
}

export function exitInbox(s){
 const entries=s.exitInbox||[]
 if(!entries.length&&!s.exitOnly)return ''
 return `<section class="inbox">
 <h2>${t('طلبات الانسحاب الخاصة','Private withdrawal requests')}</h2>
 ${entries.length?entries.map(entry=>`<article class="highlight">
 <div class="split"><b>${name(entry.person)} · <bdi>WF-${entry.caseId}</bdi></b>${status(entry)}</div>
 <small>${entry.slot?dateTime(entry.slot)+' · '+t('بتوقيت الإمارات','UAE time'):t('تواصل خاص دون موعد','Private contact without a time')}</small>
 ${entry.handled?'':btn('finishExit:'+entry.caseId,t('محاكاة محادثة فردية وإتمام الإغلاق','Simulate private conversation and complete closure'),'headset','secondary')}
 </article>`).join(''):note(t('لا توجد طلبات خاصة بانتظارك.','There are no private requests for you.'),'lock-keyhole')}
 </section>`
}
