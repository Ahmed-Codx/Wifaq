// The journey reuses the same two people and topics, never their answers.
const bilingual=(ar,en)=>({ar,en})
const backButton=()=>btn('close',t('رجوع','Back'),back(),'link')
const endButton=()=>btn('finish',t('إنهاء التجربة','Finish demo'),'check')
const skipButton=()=>btn('skip',t('المتابعة دون جلسة','Continue without a session'),'','link')
const topicsFor=s=>[
  ...s.topics.map(topic=>bilingual(
    'ما الذي نودّ الاتفاق عليه بشأن «'+topic.ar+'»؟',
    'What would we like to agree on about '+topic.en+'?')),
  bilingual('كيف نوازن بين وقتنا معًا وزيارات الأهل؟','How can we balance time together and family visits?'),
  bilingual('ما المصاريف التي نودّ التخطيط لها معًا؟','Which expenses should we plan together?'),
  bilingual('متى نحتاج إلى استراحة من النقاش؟','When should we pause a discussion?')
]

function startAfter(s){
  if(s.me)return
  const advisors=[
    {id:'advisor',name:bilingual('نورة','Noura')},
    {id:'omar',name:bilingual('عمر','Omar')}
  ]
  Object.assign(s,{
    me:{...s.person,role:'participant'},participants:[s.person,s.partner],
    parents:[{id:'p1',name:bilingual('فاطمة','Fatima')},{id:'p2',name:bilingual('أحمد','Ahmed')}],
    facilitator:advisors[0],exitFacilitators:advisors,
    sessionsCompleted:0,conversationSeconds:0,slots:days(),overlay:'',
    consent:false,approvals:{},skipped:false,inCall:false,muted:false,interrupted:false
  })
}

const requiredApprovals=['consent','partner','parentA','parentB']
const approved=s=>s.consent&&requiredApprovals.every(k=>s.approvals?.[k]===true)
const completed=s=>s.sessionsCompleted===1&&s.booking?.ended===true
const canJoin=s=>approved(s)&&!s.closed&&!s.skipped&&!s.sessionsCompleted&&s.booking?.confirmed&&!s.booking.ended

function consent(s){
  const labels=[
    t('أوافق على المشاركة','I agree to take part'),
    t('الطرف الآخر يوافق على الجلسة','My partner agrees'),
    t('يوافق أحد والديّ أو وليّ أمري','My parent or guardian approves'),
    t('يوافق أحد والدي الطرف الآخر أو وليّ أمره','My partner’s parent or guardian approves')
  ]
  return `${chip(t('تمّ القبول المتبادل','Mutual selection'),'badge-check','sage')}
    ${heading(t('جلسة واحدة اختيارية','One optional conversation'))}
    <form data-form="consent">
      <fieldset class="stack">
        <legend>${t('محاكاة الموافقات الأربع','Simulate all four approvals')}</legend>
        ${requiredApprovals.map((key,i)=>check(key,labels[i])).join('')}
      </fieldset>
      ${submit(t('اختيار الموعد','Choose a time'),'calendar-days')}
    </form>
    ${skipButton()}`
}

function booking(s){
  const b=s.booking
  if(!b)return `${chip(t('اكتملت الموافقات التجريبية','All demo approvals received'),'check','sage')}
    ${heading(t('موعد الجلسة','Choose your time'))}
    <form data-form="propose">
      ${slotPicker(s.slots)}
      <details><summary>${t('حضور وليّ الأمر · اختياري','Guardian attendance · Optional')}</summary>
        <fieldset><legend>${t('بموافقتكما معًا','With both partners’ consent')}</legend>
          <div class="stack">${radio('parent','none',t('دون مرافق','No guest'),true)}
          ${s.parents.map(p=>radio('parent',p.id,name(p))).join('')}</div>
        </fieldset>
      </details>
      ${submit(t('تأكيد الموعد التجريبي','Confirm demo time'),'calendar-check')}
    </form>${skipButton()}`
  return `${chip(t('موعد تجريبي','Demo appointment'),'calendar-check','sage')}
    ${heading(t('حواركما المشترك','Your conversation'))}
    <article class="highlight"><strong>${dateTime(b.slot)}</strong><small>${t('توقيت الإمارات','UAE time')}</small>
      <b>${guests(s).map(name).join(' · ')}</b>
    </article>
    ${btn('join',t('دخول المكالمة التجريبية','Join demo call'),'phone')}${skipButton()}`
}
const guests=s=>[...s.participants,...s.parents.filter(p=>p.id===s.booking?.parent)]

function call(s){
  const b=s.booking
  const controls=s.interrupted?btn('reconnect',t('إعادة الاتصال','Reconnect'),'refresh-cw'):
    btn('mute',s.muted?t('تشغيل الصوت','Unmute'):t('كتم الصوت','Mute'),s.muted?'mic-off':'mic','secondary',b.paused?'disabled':'')+
    btn(b.paused?'call:resume':'call:pause',b.paused?t('استئناف','Resume'):t('توقّف مؤقّت','Pause'),b.paused?'play':'pause','secondary')
  return `<div class="call">
    <div class="split">${chip(t('محاكاة بلا صوت','Simulated · No audio'),'headset','sage')}
    <bdi id="duration">${elapsed(s.conversationSeconds)}</bdi></div>
    ${heading(t('حوار موجّه','Guided conversation'))}
    <div class="guests">${guests(s).map(p=>`<div><b aria-hidden="true">${escape(p.name[ui.lang].slice(0,1))}</b><strong>${name(p)}</strong></div>`).join('')}</div>
    <div class="callControls">${controls}${btn('leave',t('إنهاء','End'),'phone-off','danger')}</div>
    ${!s.interrupted?`<article class="highlight"><h2>${b.paused?t('الحوار متوقّف مؤقتًا','Conversation paused'):local(topicsFor(s)[b.topic])}</h2>
    ${b.paused?'':btn('topic',t('تغيير الموضوع','Choose topic'),'list','link')}</article>
    <details><summary>${t('المساعدة','Help')}</summary>
    ${b.help?note(t('طلب مساعدة تجريبي','Help request simulated'),'headset','sage'):btn('call:help',t('طلب المستشارة الأسرية','Request adviser'),'headset','secondary')}
    ${btn('interrupt',t('محاكاة انقطاع الاتصال','Simulate interruption'),'wifi-off','link')}</details>`:''}
  </div>`
}

function exercises(s,data){
  const questionnaire=!!data.questionnaire&&!!s.topics.length
  const conversation=!!data.conversation&&!!completed(s)
  const courses=[]
  if(questionnaire)courses.push({
    title:s.topics[0],reason:bilingual('من مواضيع الاستبيان','Questionnaire topic'),
    exercise:bilingual('حوّل توقّعًا واحدًا إلى سؤال مفتوح.','Turn one expectation into an open question.')
  })
  if(conversation)courses.push({
    title:topicsFor(s)[s.booking.topic],reason:bilingual('من دليل الحوار','Conversation topic'),
    exercise:bilingual('اختارا خطوة عملية وموعدًا لمراجعتها.','Choose a practical step and agree when to review it.')
  })
  if(!courses.length)courses.push({
    title:bilingual('الاستماع بتأنٍ','Listening carefully'),reason:bilingual('تمرين عام','General exercise'),
    exercise:bilingual('تحدّثا بالتناوب عن يوم مثالي. ليلخّص كلّ منكما ما سمعه قبل الرد.','Take turns describing an ideal day. Summarise what you heard before replying.')
  })
  return {questionnaire,conversation,courses}
}

function plan(s){
  const p=s.learning
  const form=`<form data-form="learn">
    <fieldset class="stack"><legend>${t('اختر مواضيع التمارين','Choose exercise topics')}</legend>
      ${check('questionnaire',t('موضوع من الاستبيان','Questionnaire topic'),p?.questionnaire)}
      ${completed(s)?check('conversation',t('موضوع من الجلسة','Conversation topic'),p?.conversation):''}
    </fieldset>
    <small>${t('نستخدم العناوين فقط. يمكنك ترك الخيارات فارغة.','Only titles are used. Leave blank for a general exercise.')}</small>
    ${submit(t('حفظ','Save'),'check','secondary')}
  </form>`
  return `${chip(t('تم تسجيل الخِطبة','Engagement recorded'),'circle-check','sage')}
    ${heading(t('خطّتكما للخِطبة','Your engagement plan'),s.participants.map(name).join(' · '))}
    ${p?courseRows(p):''}
    ${p?`<details><summary>${t('تخصيص التمارين','Customise exercises')}</summary>${form}</details>`:form}
    ${s.report&&completed(s)?btn('report',t('تقرير المستشارة الأسرية','Adviser report'),'clipboard-check','secondary'):''}
    ${endButton()}`
}

function advisory(s){
  return {...s.report,reasons:[t(
    'لم تتّضح بعد توقعات الطرفين حول تقاسم المسؤوليات اليومية.',
    'Expectations about sharing daily responsibilities remain unclear.'
  )]}
}

function report(s){
  const r=advisory(s)
  return `${backButton()}
    <section class="report">
      ${chip(t('تقرير تجريبي','Sample report'),'clipboard-check','peach')}
      ${heading(t('رأي المستشارة الأسرية','Adviser’s opinion'))}
      ${reportText(r)}
      <small>${t('القرار لكما. لا يُرسل التقرير لأي جهة.','The decision is yours. No report is sent.')}</small>
      <details><summary>${t('عن التقرير','About the report')}</summary><p>${context()}</p><p>${proposed()}</p></details>
      <h3>${t('تنزيل نسخة','Download a copy')}</h3>
      <small>${t('تتضمّن النسخة الاسمين. موافقة الطرف الآخر محاكاة.','Includes both names. Partner approval is simulated.')}</small>
      ${Object.entries(titles()).map(([target,label])=>{
        const ready=r.releasedFor.includes(target)
        return `<article class="reportOption"><h4>${label}</h4>
          ${ready?btn('downloadReport:'+target,t('تنزيل','Download'),'save'):''}
          ${btn((ready?'revokeReport:':'allowReport:')+target,ready?t('إلغاء الإذن','Revoke permission'):t('السماح بالتنزيل','Allow download'),ready?'x':'check','secondary')}
        </article>`
      }).join('')}
    </section>`
}

function support(s){
  const stop=s.overlay==='withdraw'
  return `${heading(stop?t('الانسحاب من وِفاق؟','Withdraw from Wifaq?'):t('دعم خاص','Private support'),
    stop?t('تنتهي المشاركة فورًا دون إظهار السبب.','Participation ends immediately. Your reason stays private.'):t('طلب تجريبي لا يظهر للطرف الآخر أو الأسرة.','A simulated request hidden from your partner and family.'))}
    <form data-form="${s.overlay}">
      <fieldset class="stack"><legend>${t('اختر مستشارًا للتواصل الخاص','Choose a private contact')}</legend>
        ${s.exitFacilitators.map((p,i)=>radio('facilitatorId',p.id,name(p)+' · '+(i?t('المستشار الأسري','Family adviser'):t('المستشارة الأسرية','Family adviser')))).join('')}
      </fieldset>
      ${stop?'':check('ack',t('أوافق على طلب الدعم','I agree to request support'))}
      ${submit(stop?t('تأكيد الانسحاب','Confirm withdrawal'):t('طلب الدعم','Request support'),stop?'door-open':'headset',stop?'danger':'primary')}
    </form>${backButton()}`
}

function overlay(s){
  switch(s.overlay){
    case 'topic':return heading(t('دليل الحوار','Conversation guide'))+
      topicsFor(s).map((item,i)=>btn('pickTopic:'+i,local(item),i===s.booking.topic?'check':'message-circle','secondary')).join('')+backButton()
    case 'leave':return heading(t('إنهاء الجلسة؟','End your session?'),t('لا يمكن بدء جلسة أخرى.','You cannot start another session.'))+
      btn('call:end',t('إنهاء الجلسة','End session'),'phone-off','danger')+backButton()
    case 'follow':case 'withdraw':return support(s)
    case 'requested':return mark('check')+heading(t('تم تسجيل الطلب التجريبي','Demo request recorded'),name(s.follow.guide))+
      btn('close',t('العودة','Return'),back())
    case 'report':if(completed(s)&&s.report)return report(s)
  }
  return backButton()
}

function renderAfter(s){
  startAfter(s)
  if(s.closed)return mark('lock-keyhole')+heading(t('انتهت المشاركة','Participation ended'),t('طلب خاص تجريبي','Simulated private request')+' · '+name(s.exitRequest.guide))+endButton()
  if(s.overlay)return overlay(s)
  const content=(completed(s)||s.skipped)?plan(s):!approved(s)?consent(s):s.inCall?call(s):booking(s)
  return content+`<details><summary>${t('الدعم والانسحاب','Support and withdrawal')}</summary>
    ${btn('follow',t('طلب دعم خاص','Private support'),'headset','link')}
    ${btn('withdraw',t('انسحاب','Withdraw'),'door-open','link')}</details>`
}

function render(s){
  return renderAfter(s)
    .replace(/data-(act|form)="/g,'data-$1="after-')
    .replace(/name="(consent|partner|parentA|parentB|ack|facilitatorId|slot)"/g,'name="$1" required')
}

function handle(action,data,s){
  startAfter(s)
  const [key,value]=action.replace(/^after-/,'').split(':')
  if(key==='finish'){if(s.closed||s.skipped||completed(s))s.done=true;return}
  if(s.closed)return
  if(key==='close'){s.overlay='';return}
  if(key==='follow'||key==='withdraw'){
    if(s.overlay!==key){s.overlay=key;return}
    const guide=s.exitFacilitators.find(g=>g.id===data.facilitatorId)
    if(!guide)return
    if(key==='withdraw'){
      s.exitRequest={guide,caseId:s.caseId,handled:false}
      s.closed=true
      s.inCall=false
      s.overlay=''
      s.report=s.booking=s.learning=s.follow=null
    }else if(data.ack){
      s.follow={guide}
      s.overlay='requested'
    }
    return
  }
  if(s.skipped||completed(s)){
    if(key==='learn')s.learning=exercises(s,data)
    if(!completed(s)||!s.report)return
    if(key==='report')s.overlay='report'
    if(['allowReport','revokeReport'].includes(key)&&['loan','grant'].includes(value)){
      const targets=new Set(s.report.approvedFor)
      if(key==='allowReport')targets.add(value)
      else targets.delete(value)
      s.report.approvedFor=[...targets]
      s.report.releasedFor=[...targets]
    }
    if(key==='downloadReport')exportReport({...s,report:advisory(s)},value,s.report.revision)
    return
  }
  const b=s.booking
  if(key==='skip'&&!s.inCall&&!b?.started){
    s.skipped=true
    s.booking=s.report=null
    s.learning=exercises(s,{})
    s.overlay=''
    return
  }
  if(key==='consent'&&!b&&!approved(s)){
    s.approvals=Object.fromEntries(requiredApprovals.map(k=>[k,data[k]==='on']))
    s.consent=requiredApprovals.every(k=>s.approvals[k])
    return
  }
  if(!approved(s))return
  if(key==='propose'&&!b&&!s.sessionsCompleted){
    const parent=data.parent||'none'
    if(!s.slots.includes(data.slot)||!['none',...s.parents.map(p=>p.id)].includes(parent))return
    s.booking={slot:data.slot,parent:parent==='none'?null:parent,confirmed:true,paused:false,topic:0,help:false,ended:false}
    return
  }
  if(!canJoin(s))return
  if(key==='join'&&!b.started){b.started=true;s.inCall=true;return}
  if(!s.inCall)return
  switch(key){
    case 'reconnect':s.interrupted=false;break
    case 'topic':case 'leave':s.overlay=key;break
    case 'mute':if(!b.paused)s.muted=!s.muted;break
    case 'interrupt':s.interrupted=true;break
    case 'pickTopic':
      if(topicsFor(s)[Number(value)])b.topic=Number(value)
      s.overlay=''
      break
    case 'call':
      if(value==='pause'||value==='resume')b.paused=value==='pause'
      if(value==='help')b.help=true
      if(value==='end'&&s.overlay==='leave'){
        b.ended=true
        b.help=b.paused=false
        s.overlay=''
        s.inCall=s.interrupted=s.muted=false
        s.sessionsCompleted=1
        s.report={author:s.facilitator,issuedAt:new Date().toISOString(),revision:s.caseId+'-1',outlook:'uncertain',approvedFor:[],releasedFor:[]}
      }
      break
  }
}

function tick(s){
  if(!s?.inCall||s.interrupted||!canJoin(s)||s.booking.paused)return
  s.conversationSeconds++
  const timer=document.getElementById('duration')
  if(timer)timer.textContent=elapsed(s.conversationSeconds)
}
globalThis.After={render,handle,tick}
