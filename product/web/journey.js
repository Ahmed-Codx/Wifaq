import {voicePanel} from './voice.js'
import {participantReport} from './reports.js'
import {withdraw} from './closure.js'
import {ui,t,local,name,icon,btn,submit,chip,mark,note,radio,check,heading,dateTime,slotPicker,next,back,escape} from './ui.js'

const followBtn=s=>btn('follow',s.follow?t('موعدي الفردي','My private session'):t('طلب جلسة فردية','Private support'),'headset','secondary')
const privacyBtn=()=>btn('privacy',t('حدود الخصوصية','Privacy limits'),'shield-check','link')
const refresh=()=>btn('refresh',t('تحديث الحالة','Check status'),'refresh-cw','secondary')

export function verify(s){
 const isParticipant=s.me.role==='participant'
 return `${mark('fingerprint')}${heading(t('التحقّق من الهوية','Verify your identity'),
 t('هذه محاكاة للهوية الرقمية. لا تُدخل أي بيانات حقيقية.','UAE PASS verification is simulated. Please use fictional details only.'))}
 <article class="highlight"><b>${name(s.me)}</b><small>${isParticipant?t('التحقّق من الهوية لا يعني الموافقة على المشاركة.','Verification is separate from your consent to participate.'):t('يخصّ هذا الحساب دورك في البرنامج فقط.','This account is specific to your programme role.')}</small></article>
 ${btn('verify',t('محاكاة التحقّق بالهوية الرقمية','Simulate UAE PASS verification'),'fingerprint')}
 ${privacyBtn()}`
}

function consent(){
 return `${chip(t('تم التحقّق التجريبي','Demo verification complete'),'badge-check','sage')}
 ${heading(t('قرار المشاركة لك','Your choice to take part'),t('اختيارك يخصّ المشاركة في وِفاق فقط. قرار الزواج يبقى لكما. يمكن لكلّ طرف الانسحاب دون تفسير.','Your choice applies only to Wifaq. You both decide whether to marry. Either person may withdraw without explaining.'))}
 ${note(t('موافقة كل أسرة مستقلة. لا تطّلع الأسرة على إجاباتك، ولا تشارك في المكالمة إلا باتفاقكما.','Each family approves separately. No family member sees your answers. Both people must agree before a guardian can attend.'),'users-round','sage')}
 <p>${t('تبقى إجاباتك خاصة بك حتى تؤكّد المتابعة أو طلب الدعم. بعد التأكيد لا يطّلع عليها سواك والمستشار الأسري المكلّف بحالتكما.','Your answers remain private until you confirm that you want to continue or request support. Only you and your assigned facilitator can then read them.')}</p>
 ${privacyBtn()}
 <form data-form="consent">
 ${check('consent',t('أختار المشاركة بإرادتي وأفهم حدود الخصوصية.','I freely choose to participate and understand the privacy limits.'))}
 ${submit(t('تأكيد المشاركة','Confirm participation'), 'check')}
 </form>`
}

function waiting(s){
 return `${mark('hourglass')}${heading(t('ننتظر اكتمال الموافقات','Waiting for approvals'),t('يبدأ الاستبيان بعد أن يختار الطرفان المشاركة وتوافق الأسرتان كلٌّ على حدة.','Preparation opens when both participants consent and each family approves independently.'))}
 <div class="line"><b>${t('موافقتك','Your consent')}</b>${chip(t('تمّت','Confirmed'),'circle-check','sage')}</div>
 <div class="line"><b>${t('موافقات الأسرتين','Family approvals')}</b><bdi>${s.approvals} / 2</bdi></div>
 ${note(t('للتجربة، سجّل الخروج وادخل بحساب الطرف الآخر ثم بحساب كل وليّ أمر. لن تتغيّر موافقتك بتبديل الحساب.','For this demo, sign out and use the other participant and both parent accounts in turn. Switching accounts keeps your choice.'),'users-round','peach')}
 ${refresh()}`
}

function question(s){
 const i=ui.index,q=s.questions[i],a=s.answers.find(ans=>ans.index===i)
 const editing=ui.mode==='edit',last=i===s.questions.length-1
 const response=(opt,n)=>`<button type="button" name="choice" value="${n}" data-act="pickAnswer:${n}"
   class="answerPick${n===3?' skipAnswer':''}"${a?.choice===n?' aria-current="true"':''}>
   <span>${local(opt)}</span>${icon(a?.choice===n?'circle-check':t('chevron-left','chevron-right'),20)}</button>`
 const count=`<bdi>${i+1} / ${s.questions.length}</bdi>`
 const custom=a?.choice===-1?a.custom:''
 const backward=editing?btn('review',t('إلغاء التعديل','Cancel edit'),back(),'link'):i>0?btn('previous',t('السابق','Back'),back(),'link'):''
 return `<div class="questionTop"><b>${local(q.group)}</b>${count}</div>
 <progress max="${s.questions.length}" value="${i+1}" aria-label="${t('السؤال الحالي','Current question')}"></progress>
 ${editing&&s.decision==='support'?note(t('عند تعديل إجابة تعود الإجابات إلى مسوّدة خاصة بك حتى تؤكّد اختيارك من جديد.','Editing returns your answers to a private draft until you confirm your choice again.'),'lock-keyhole','peach'):''}
 <form data-form="answer" data-key="${i}" autocomplete="off">
 <div class="questionCard" role="group" aria-labelledby="questionTitle" aria-describedby="questionHint">
 <h1 id="questionTitle" tabindex="-1"><span class="sr">${t('السؤال','Question')} ${count}. </span>${local(q.title)}</h1>
 <small id="questionHint">${editing||last?t('اختر إجابة للعودة إلى المراجعة.','Choose an answer to return to review.'):t('اختر إجابة للانتقال تلقائيًا إلى السؤال التالي.','Choose an answer to go straight to the next question.')}</small>
 <div class="stack answerOptions">
 ${q.choices.slice(0,3).map(response).join('')}
 <div class="customOption">
 <button type="button" data-act="customAnswer" class="answerPick ownAnswer" aria-controls="customEditor" aria-expanded="${!!custom}">
 ${icon('pencil',18)}<span>${t('أكتب إجابتي بنفسي','Write my own answer')}</span>${custom?icon('circle-check',20):''}</button>
 <div id="customEditor"${custom?'':' hidden'}>
 <label class="field"><span class="sr">${t('إجابتي','My answer')}</span>
 <textarea name="custom" rows="3" dir="auto" autocomplete="off" spellcheck="false" aria-describedby="answerLimit" placeholder="${t('استخدم مثالًا خياليًا في التجربة','Use a fictional example in this demo')}">${escape(custom)}</textarea></label>
 <div class="split"><small id="answerLimit"><bdi data-length>${Array.from(custom).length} / 500</bdi> ${t('حرف','characters')}</small>
 ${submit(editing||last?t('حفظ ومراجعة','Save and review'):t('حفظ ومتابعة','Save and continue'),next(),'primary trailing')}</div>
 </div></div>
 ${response(q.choices[3],3)}
 </div></div>
 <div class="questionFoot">${backward}<small>${icon('lock-keyhole',15)}<span>${t('إجاباتك خاصة. لا يراها الطرف الآخر أو الأسرتان.','Your answers stay hidden from your partner and both families.')}</span></small></div>
 </form>`
}

export function answerText(s,a){
 return a.choice===-1?`<bdi dir="auto" class="ownWords">${escape(a.custom)}</bdi>`:local(s.questions[a.index].choices[a.choice])
}
export function answerRows(s,answers,editable=false){
 return answers.map(a=>{
 const q=s.questions[a.index]
 return `<div class="response"><div><small>${local(q.title)}</small><b>${answerText(s,a)}</b>
 ${editable&&a.audience!=='facilitator'?chip(t('إجابة سابقة خاصة بك','Private earlier answer'),'lock-keyhole'):''}</div>
 ${editable?btn('edit:'+a.index,t('تعديل','Edit'),'pencil','link') : ''}</div>`
 }).join('')
}

function decision(s){
 const complete=s.decision==='continue'
 const clarification=s.decision==='support'
 if(complete)return `${mark('hourglass')}${heading(t('تم حفظ اختيارك','Your choice is saved'), t('يُفتح الحجز عند اختياركما المتابعة. لا تُعرَض إجاباتك للطرف الآخر.','Booking opens when both people continue. Your partner cannot read your answers.'))}
 ${note(t('للتجربة، أكمل الخطوات من الحساب الآخر، ثم حدّث هذه الصفحة.','In this demo, complete the steps on the other account, then refresh.'))}
 ${refresh()}${btn('support',t('تغيير قراري وطلب دعم','Change my decision and request help'),'headset','secondary')}`
 return `${heading(t('المراجعة والقرار','Review and decide'),t('راجع إجاباتك قبل تأكيد اختيارك. لن يطّلع عليها الطرف الآخر أو الأسرتان.','Review your answers before confirming. Your partner and families cannot see them.'))}
 ${note(t('يتولّى المستشار الأسري المكلّف بحالتكما مقارنة الإجابات على انفراد. يساعده نموذج أوّلي للذكاء الاصطناعي في اقتراح مواضيع للحوار.','Only your assigned facilitator can compare submitted answers. A local AI prototype can suggest discussion topics for their review.'),'lock-keyhole','sage')}
 <details data-id="answers"><summary>${t('عرض الإجابات وتعديلها','Review and edit answers')} (${s.answers.length})</summary>${answerRows(s,s.answers,true)}</details>
 ${clarification?note(t('أرسلت طلب دعم للمستشارة الأسرية. يمكنك حجز جلسة فردية أو العودة لاختيارك متى شئت.','Your facilitator has a request for support. You can book a private session or revisit your choice at any time.'),'headset','sage')+followBtn(s):''}
 <form data-form="decide"><fieldset><legend>${t('ما الخطوة التي تناسبك؟','What would you like to do?')}</legend>
 <div class="stack">${radio('value','continue',t('المتابعة','Continue'))}${radio('value','support',t('طلب توضيح أو دعم مختصّ','Ask for clarification or support'))}${radio('value','withdraw',t('الانسحاب','Withdraw'))}</div></fieldset>
 ${submit(t('مراجعة قراري','Review my choice'),next(),'primary trailing')}</form>`
}
export function confirmDecision(s,type){
 if(type==='withdraw')return withdraw(s)
 const support=type==='support'
 const selected=s.answers.filter(a=>a.audience==='facilitator')
 return `<p>${support?t('يمكنك طلب توضيح على انفراد. يبقى الحجز المشترك معلّقًا حتى تختارا المتابعة.','Ask for support privately. A joint call stays on hold until both of you continue.'):t('بعد التأكيد تُقفل الإجابات للتعديل. يبدأ الحجز عندما يختار الطرفان المتابعة.','Confirming locks your answers. You can book together when both of you choose to continue.')}</p>
 ${selected.length?note(t('تتلقّى المستشارة الأسرية المكلّفة بحالتكما الإجابات عند التأكيد. لا يراها الطرف الآخر أو الأسرتان.','On confirmation, only your assigned facilitator receives your submitted answers. Your partner and families cannot see them.')+'<br>'+name(s.facilitator)+' · '+selected.length+' '+t('إجابات','answers'),'lock-keyhole','sage'):''}
 ${selected.length<s.answers.length?note(t('تظلّ الإجابات السابقة التي لم تختر مشاركتها مع المستشار الأسري خاصة بك.','Earlier answers you did not choose to give your facilitator stay private.')):''}
 ${support?btn('decide:support',t('طلب الدعم','Request support'),'headset'):btn('decide:continue',t('تأكيد المتابعة','Confirm and continue'),'check')}
 ${btn('close',t('رجوع','Go back'),'','secondary')}`
}
export function bookingInfo(s,b){
 const attendees=[...s.participants,...s.parents.filter(p=>p.id===b.parent)]
 return `<article class="highlight"><strong>${icon('calendar-days')} ${dateTime(b.slot)}</strong><small>${t('بتوقيت الإمارات','UAE time')}</small>
 <small>${t('الحضور','Attendees')}</small><b>${attendees.map(name).join(t('، ', ', '))}</b>
 <small>${t('محاكاة للإشراف الآلي وطلب المستشارة الأسرية','AI moderation and facilitator requests are simulated')} · ${name(s.facilitator)}</small></article>`
}
function booking(s){
 const again=s.booking?.ended
 const b=again?s.upcoming:s.booking, waiting=b?.proposedBy===s.me.id
 if(b?.confirmed)return `${chip(t('تم التأكيد','Confirmed'),'calendar-check','sage')}${heading(t('موعدكما المشترك','Your guided conversation'))}${bookingInfo(s,b)}
 ${btn('join',t('دخول المكالمة التجريبية','Join demo call'),'phone')}`
 if(b && ui.mode!=='counter')return `${heading(waiting?t('بانتظار موافقة الطرف الآخر','Awaiting agreement'):t('موعد مقترح لكما','Proposed appointment'),waiting?t('يمكن للطرف الآخر تأكيد الموعد والحضور أو اقتراح تغيير.','Your proposed spouse can agree or suggest a change.'):t('تأكّد من الموعد وأسماء الحاضرين قبل الموافقة.','Review the date and the people attending before agreeing.'))}
 ${bookingInfo(s,b)}${waiting?refresh():btn('confirm',t('تأكيد الموعد والحضور','Confirm time and attendees'),'check')}
 ${btn('counter',t('اقتراح تغيير','Suggest a change'),'calendar-clock','secondary')}
 ${again?btn('cancelNext',t('إلغاء اقتراح الجلسة التالية','Cancel next proposal'),'','link'):''}`
 return `${heading(again?t('موعد لحوار جديد','Another conversation'):t('اختيار موعد الحوار','Plan your conversation'),t('يتطلّب الموعد والحضور موافقة كلّ منكما. حضور وليّ الأمر يخضع لضوابط البرنامج.','Both people agree to the time and guest list. Guardian attendance follows programme rules.'))}
 <form data-form="propose">${slotPicker(s.slots)}
 <fieldset><legend>${t('مَن يحضر معكما؟','Who joins you?')}</legend><div class="stack">
 ${radio('parent','none',t('دون وليّ أمر','No guardian'),!b?.parent)}
 ${s.parents.map(p=>radio('parent',p.id,t('بحضور ','With ')+name(p),b?.parent===p.id)).join('')}</div></fieldset>
 ${note(s.participants.map(name).join(t('، ', ', '))+' · '+t('محاكاة للإشراف وطلب المستشارة الأسرية','Moderation and facilitator requests are simulated')+' · '+name(s.facilitator),'headset')}
 ${s.slots.length?submit(t('إرسال اقتراح للطرف الآخر','Send proposal'),'calendar-plus'):refresh()}
 ${b?btn('home',t('إلغاء التغيير','Cancel changes'),'','secondary'):''}
 </form>`
}

export function elapsed(seconds=0){
 return [Math.floor(seconds/3600),Math.floor((seconds%3600)/60),Math.floor(seconds%60)].map(n=>String(n).padStart(2,'0')).join(':')
}
function duration(s){
 if(s.me.role!=='participant')return ''
 return `<details class="duration" data-id="duration"><summary>${t('وقت الاتصال المشترك التجريبي','Simulated time together')} · <bdi id="duration">${elapsed(s.conversationSeconds)}</bdi></summary>
 <small>${t('يُحتسب الوقت عند اتصالكما معًا دون توقّف مؤقت. لا نتحقّق من الكلام الفعلي. لم يُحدّد حدّ أدنى للساعات ولا تُتّخذ أي قرارات تمويل هنا.','Time counts while both accounts are connected and unpaused. Speech is not verified. No minimum hours are set and no funding decisions are made.')}</small></details>`
}

export function call(s){
 const b=s.booking,parent=s.me.role==='parent'
 const people=[...s.participants,...s.parents.filter(p=>p.id===b.parent)]
 const offline=ui.interrupted
 return `<div class="call">
 ${heading(t('حوار موجّه','Guided conversation'))}
 ${voicePanel()}
 <div class="callControls">
 ${!offline?btn('mute',ui.muted?t('تشغيل الصوت','Unmute'):t('كتم الصوت','Mute'),ui.muted?'mic-off':'mic','secondary',b.paused?'disabled':''):''}
 ${!parent&&!offline?btn(b.paused?'call:resume':'call:pause',b.paused?t('استئناف','Resume'):t('توقّف مؤقّت','Pause'),b.paused?'play':'pause','secondary'):''}
 ${btn('leave',t('مغادرة','Leave'),'phone-off','danger')}
 </div>
 ${duration(s)}
 <div class="guests">${people.map(person=>`<div><b aria-hidden="true">${escape(person.name[ui.lang].slice(0,1))}</b><strong>${name(person)}</strong></div>`).join('')}</div>
 ${offline?btn('reconnect',t('إعادة الاتصال','Reconnect'),'refresh-cw'):`<article class="highlight"><small>${t('دليل الحوار','Topic guide')} · <bdi>${b.topic+1} / ${s.topics.length}</bdi></small>
 <h2>${b.paused?t('المكالمة متوقّفة مؤقتًا','Call paused'):local(s.topics[b.topic])}</h2>
 ${!parent&&!b.paused?btn('topic',t('تغيير الموضوع','Choose topic'),'list','link'):''}</article>`}
 ${!parent&&!offline ? (b.help?note(t('طلبك بانتظار المستشارة الأسرية.','Help requested. Waiting for the facilitator.'),'hourglass','sage'):btn('call:help',t('محاكاة طلب المستشارة الأسرية','Simulate help request'),'headset','secondary')):''}
 <p class="subtle">${t('بيانات التواصل مخفية، ويظلّ التسجيل الخارجي وتبادل البيانات ممكنَين. طلب المساعدة هنا تجريبي.','Contact details are hidden. External recording and sharing remain possible. Help requests are simulated.')}</p>
 ${!offline?btn('interrupt',t('محاكاة انقطاع الاتصال','Simulate interruption'),'wifi-off','link'):''}</div>`
}
export function courseRows(plan){
 return plan.courses.map(c=>`<details><summary>${local(c.title)}</summary><p>${local(c.reason)}</p><p><strong>${t('تمرين','Exercise')}</strong><br>${local(c.exercise)}</p></details>`).join('')
}
function nextSession(s){
 const pending=s.upcoming
 const newPlan=s.sessionsCompleted>1&&s.learning
 return `${duration(s)}
 <small>${t('عدد الجلسات المكتملة','Completed sessions')} · <bdi id="sessionCount">${s.sessionsCompleted??1}</bdi></small>
 ${pending?note(t('اقتُرح موعد آخر. راجع الموعد والحضور متى شئت.','There is a proposal for another session. You can review the time and attendees.'),'calendar-clock','peach'):''}
 ${btn('another',pending?t('مراجعة الجلسة التالية','Review next session'):t('اقتراح حوار آخر','Another conversation'),'calendar-plus','secondary')}
 ${newPlan?note(t('لم تتغيّر خطّتك تلقائيًا. عدّل الأذونات لاستخدام موضوع الجلسة الأخيرة.','Your existing plan stays as it was. Update permissions to use the latest conversation topic.'),'book-open-check'):''}`
}
function learning(s){
 if(ui.mode==='another'||ui.mode==='counter')return booking(s)+btn('home',t('العودة إلى التعلّم','Return to learning'),'book-open-check','link')
 const p=s.learning
 if(!p||ui.mode==='personalise')return `${mark('sprout')}${heading(t('خطّتك بإذنك','Learning on your terms'),t('حدّد ما تسمح باستخدامه لاقتراح تمارين تجريبية بالذكاء الاصطناعي. تراجع المستشارة الأسرية الاقتراحات قبل عرضها.','Choose what the simulated AI can use to suggest exercises. A facilitator reviews suggestions before release.'))}
 ${nextSession(s)}
 <form data-form="learn">
 ${check('questionnaire',t('السماح باستخدام عنوان أول موضوع قدّمته للمستشارة الأسرية في الاستبيان','Use the first questionnaire topic submitted to my facilitator'),p?.questionnaire)}
 ${check('conversation',t('السماح باستخدام آخر موضوع في دليل الحوار','Use the last topic in the conversation guide'),p?.conversation)}
 <small>${t('نستخدم العناوين فقط، دون الإجابات أو التسجيلات. إن لم يتوفر أيّ موضوع مأذون به فستحصل على تمرين عام. يمكنك ترك الخيارين فارغين وطلب دعم فردي.','Only topic labels are used, never answers or audio. Leave both unchecked for general exercises. If no permitted topic is available, you get a general exercise. Private support is available either way.')}</small>
 ${submit(t('حفظ اختياراتي','Save preferences'),'check')}
 ${p?btn('home',t('رجوع','Back'),'','link'):''}</form> ${followBtn(s)}${participantReport(s)}`
 const custom=p.questionnaire||p.conversation
 return `${heading(t('خطّة التعلّم','Learning plan'))}
 ${nextSession(s)}
 ${custom&&!p.reviewed?note(t('بانتظار مراجعة المستشارة الأسرية في التجربة. لن تظهر الاقتراحات قبل اعتمادها.','Waiting for demo facilitator review. Recommendations appear after approval.'),'hourglass')+refresh():
 chip(custom?t('اعتمدتها المستشارة الأسرية في التجربة','Reviewed · Demo facilitator'):t('تمارين عامة','General exercises'),'book-open-check','sage')+courseRows(p)}
 ${btn('personalise',t('تعديل الأذونات','Manage permissions'),'settings-2','link')}
 ${followBtn(s)}${participantReport(s)}`
}

export function followView(s){
 const guides=s.exitFacilitators
 const selected=s.follow?.guide||guides[0]
 return `<p>${t('يمكنك مناقشة فكرة الانسحاب على انفراد قبل اتخاذ أي قرار. طلب الجلسة لا يُنهي مشاركتك.','You can talk privately about withdrawing before making any decision. Requesting a session leaves your case open.')}</p>
 ${note(t('لا يظهر طلبك للأسرة أو للطرف الآخر. يوضّح المستشار الأسري حدود السرّية قبل البدء، ومنها الحالات التي تستلزم تدخّلًا لحماية شخص من خطر.','Your family and proposed spouse cannot see this request. Before you start, the facilitator explains limits to confidentiality, including when help is needed to protect someone from harm.'),'lock-keyhole','sage')}
 ${s.follow?note(name(selected)+' · '+(s.follow.slot?t('محجوز بتوقيت الإمارات','Booked · UAE time')+' · '+dateTime(s.follow.slot):t('تم طلب جلسة فردية.','Private session requested.')),'calendar-check'):''}
 <form data-form="follow">
 <fieldset><legend>${t('مَن تفضّل لجلسة فردية؟','Choose a guide for your private session')}</legend>
 <div class="stack">${guides.map((guide,i)=>radio('facilitatorId',guide.id,name(guide)+' · '+(i===0?t('المستشارة الأسرية','Female facilitator'):t('المستشار الأسري','Male facilitator')),selected.id===guide.id)).join('')}</div></fieldset>
 ${slotPicker(s.privateSlots,true)}
 ${check('ack',t('قرأت حدود السرّية.','I have read the confidentiality limits.'))}
 ${submit(s.follow?t('تحديث طلبي','Update my request'):t('إرسال طلبي','Submit request'),'calendar-plus')}</form>`
}

export function participant(s){
 const step=!s.verified||!s.consent||!s.ready?0:ui.mode==='edit'||s.answers.length<s.questions.length?1:!s.mutual?2:!s.booking?.confirmed?3:!s.booking.ended?4:5
 const labels=t(['الموافقات','الاستعداد','القرار','الحجز','الحوار','التعلّم'],['Consent','Preparation','Decision','Booking','Call','Learning'])
 const content=!s.verified?verify(s):!s.consent?consent():!s.ready?waiting(s):step===1?question(s):step===2?decision(s):step===5?learning(s):ui.inCall?call(s):booking(s)
 return `<div class="layout">
 <aside class="rail"><h2>${t('رحلتي في وِفاق','My journey')}</h2>
 <ol>${labels.map((l,i)=>`<li ${i===step?'aria-current="step"':''} class="${i<step?'done':''}"><span>${i<step?icon('check',17):i+1}</span><b>${l}</b></li>`).join('')}</ol></aside>
 <section class="panel">${content}</section>
 <aside class="side">
 ${s.consent&&s.verified&&step!==5&&!ui.inCall?followBtn(s):''}
 ${s.verified&&s.consent?privacyBtn():''}
 ${btn('withdraw',t('الانسحاب من البرنامج','Withdraw from programme'),'door-open','link')}
 </aside></div>`
}
