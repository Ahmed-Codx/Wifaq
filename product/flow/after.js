// Offline counterpart to the existing showcase API. Keep the same case and
// two people, but never copy their questionnaire answers into this view.
const bilingual = (ar,en) => ({ar,en})
const voicePanel = () => chip(t('مكالمة تجريبية بلا صوت','Simulated call · No audio'),'headset','sage')
const reportButton = () => btn('report',t('عرض تقرير المستشارة الأسرية','View facilitator report'),'clipboard-check','secondary')
const backButton = () => btn('close',t('رجوع','Back'),back(),'link')
const endButton = () => btn('finish',t('إنهاء التجربة','Finish demo'),'check','primary')
const topicsFor = s => [
  ...s.topics.map(topic => bilingual(
    'ما الذي نحتاج إلى الاتفاق عليه بشأن «'+topic.ar+'»؟',
    'What would we like to agree on about '+topic.en+'?')),
  bilingual('كيف نوازن بين وقتنا معًا وزيارات الأهل؟','How could we balance time together with family visits?'),
  bilingual('ما المصاريف التي نودّ التخطيط لها معًا؟','Which expenses would we like to plan together?'),
  bilingual('متى نحتاج إلى استراحة من النقاش؟','When might we need a break from a discussion?')
]

function startAfter(s){
  if(s.me)return
  const advisors=[
    {id:'advisor',name:bilingual('نورة','Noura')},
    {id:'omar',name:bilingual('عمر','Omar')}
  ]
  Object.assign(s,{
    me:{...s.person,role:'participant'}, participants:[s.person,s.partner],
    parents:[{id:'p1',name:bilingual('فاطمة','Fatima')},{id:'p2',name:bilingual('أحمد','Ahmed')}],
    facilitator:advisors[0],exitFacilitators:advisors,
    sessionsCompleted:0,conversationSeconds:0,slots:days(),privateSlots:privateTimes(),
    mode:'',overlay:'',consent:false,inCall:false,interrupted:false,muted:false
  })
}

function programmeConsent(s){
  return `${chip(t('تم تسجيل الخطبة','Khitbah recorded'),'badge-check','sage')}
    ${heading(t('هل ترغب في متابعة الحوار؟','Ready to continue together?'))}
    ${note(s.participants.map(name).join(' · ')+'<br>'+t('سنستخدم الاستبيان نفسه. تبقى إجاباتك خاصة.','We’ll use your existing questionnaire. Your answers stay private.'),'shield-check')}
    <form data-form="consent">
      ${check('consent',t('أختار المشاركة بإرادتي.','I freely choose to take part.'))}
      <small>${t('سنحاكي موافقة الطرف الآخر ووليّ أمر من كل أسرة.','Your partner’s consent and one guardian’s approval per family are simulated.')}</small>
      ${submit(t('تأكيد المشاركة','Confirm participation'),'check')}
    </form>
    <details><summary>${t('الخصوصية والمشاركة','Privacy and consent')}</summary>
      <p>${t('لا يطّلع الطرف الآخر أو الأسرتان على إجاباتك. يتطلّب حضور وليّ الأمر موافقة الطرفين. يمكنك الانسحاب دون تفسير، وقرار الزواج لكما وحدكما.','Your partner and both families cannot see your answers. Both of you must agree to each guest. You can withdraw without giving a reason. The decision to marry belongs to you both.')}</p>
    </details>`
}

// The demo report only references the shared conversation. No private notes,
// scores, health answers or questions are copied into the printable document.
function advisory(s){
  return {...s.report,reasons:[t(
    'طلب الطرفان حوارًا آخر قبل الاتفاق على الخطوات المقبلة.',
    'Both participants requested another conversation before agreeing on next steps.'
  )]}
}

function exercises(s,data){
  const questionnaire=!!data.questionnaire, conversation=!!data.conversation
  const courses=[]
  if(questionnaire && s.topics.length){
    const topic=s.topics[0]
    courses.push({
      title:bilingual('مقارنة التوقّعات حول '+topic.ar,'Comparing expectations · '+topic.en),
      reason:bilingual('سمحت باستخدام عنوان هذا الموضوع من الاستبيان.','You allowed this topic from your questionnaire.'),
      exercise:bilingual('اكتب توقّعًا واحدًا عن هذا الموضوع، ثم حوّله إلى سؤال مفتوح واطرحه على الطرف الآخر إن رغبت.','Write down one expectation about this topic. Turn it into an open question to ask if you wish.')
    })
  }
  if(conversation){
    courses.push({
      title:topicsFor(s)[s.booking.topic],
      reason:bilingual('سمحت باستخدام موضوع الحوار الأخير.','You allowed the last topic in your conversation guide.'),
      exercise:bilingual('اقترحا خطوة عملية لكلّ منكما، ثم اتفقا على موعد لمراجعتها معًا.','Each suggest one practical step. Pick a time to revisit those steps together.')
    })
  }
  if(!courses.length)courses.push({
    title:bilingual('الاستماع بتأنٍ','Listening with care'),
    reason:bilingual('تمرين عام متاح للجميع دون استخدام معلومات شخصية.','A general exercise for everyone. No personal information is used.'),
    exercise:bilingual('تحدّثا بالتناوب عن يوم مثالي. ليلخّص كلّ طرف ما سمعه قبل أن يردّ.','Take turns describing an ideal day. Summarise what you heard before replying.')
  })
  return {questionnaire,conversation,courses,reviewed:true}
}

function overlay(s){
  switch(s.overlay){
    case 'topic':
      return heading(t('دليل الحوار','Conversation guide'))+
        topicsFor(s).map((item,i)=>btn('pickTopic:'+i,local(item),i===s.booking.topic?'check':'message-circle','secondary')).join('')+backButton()
    case 'leave':
      return heading(t('مغادرة المكالمة؟','Leave the call?'),t('يمكنك العودة إذا بقيت الجلسة مفتوحة.','You can return while the session is open.'))+
        btn('call:end',t('إنهاء الجلسة للجميع','End for everyone'),'phone-off','danger')+
        btn('leaveOnly',t('مغادرة فقط','Leave for now'),'door-open','secondary')+backButton()
    case 'follow':
      return heading(t('جلسة فردية خاصة','Private follow-up'))+followView(s)+backButton()
    case 'requested':
      return mark('calendar-check')+heading(t('تم حفظ طلبك التجريبي','Private request simulated'),
        name(s.follow.guide)+(s.follow.slot?' · '+dateTime(s.follow.slot):''))+
        note(t('لن يتم التواصل معك في هذه التجربة.','No one will contact you in this demo.'),'lock-keyhole','sage')+
        btn('close',t('العودة إلى رحلتي','Return to my journey'),back())
    case 'withdraw':
      return heading(t('الانسحاب من وِفاق؟','Withdraw from Wifaq?'))+withdraw(s)
    case 'report':
      return backButton()+note(t('موافقة الطرف الآخر على التنزيل محاكاة.','The other participant’s download permission is simulated.'),'shield-check')+
        participantReport({...s,report:advisory(s)})
  }
}

function renderAfter(s){
  startAfter(s)
  Object.assign(ui,{mode:s.mode,muted:s.muted,interrupted:s.interrupted,inCall:s.inCall})
  if(s.closed)return closed(s)+endButton()
  if(s.overlay)return overlay(s)
  if(s.inCall)return call({...s,topics:topicsFor(s)})
  let content
  if(!s.consent)content=programmeConsent(s)
  else if(!s.booking?.ended)content=
    chip(t('موافقة الأسرتين · محاكاة','Both families approved · Simulated'),'users-round','sage')+booking(s)
  else content=learning(s)
  if(content.includes('data-form="propose"')){
    content+=`<small>${t('سنحاكي موافقة الطرف الآخر على الموعد والحضور.','Agreement to the proposed time and attendees is simulated.')}</small>`
  }
  if(s.learning && !s.mode)content+=endButton()
  return content+followBtn(s)+btn('withdraw',t('الانسحاب من البرنامج','Withdraw from programme'),'door-open','link')
}

function render(s){
  return renderAfter(s)
    .replace(/data-(act|form)="/g,'data-$1="after-')
    .replace(/name="(consent|ack|facilitatorId)"/g,'name="$1" required')
    .replace('<select name="slot">',s.overlay?'<select name="slot">':'<select name="slot" required>')
}

function handle(action,data,s){
  startAfter(s)
  const [key,value]=action.replace(/^after-/,'').split(':')
  if(key==='finish'){s.done=true;return}
  if(s.closed)return
  if(key==='close'){s.overlay='';return}
  if(key==='follow'||key==='withdraw'){
    if(s.overlay!==key){s.overlay=key;return}
    const guide=s.exitFacilitators.find(g=>g.id===data.facilitatorId)
    if(!guide||(data.slot&&!s.privateSlots.includes(data.slot)))return
    if(key==='withdraw'){
      s.exitRequest={guide,slot:data.slot||null,caseId:s.caseId,handled:false}
      s.closed=true
      s.inCall=false
      s.overlay=''
      s.report=s.booking=s.learning=s.follow=null
    }else if(data.ack){
      s.follow={guide,slot:data.slot||null}
      s.overlay='requested'
    }
    return
  }
  if(key==='consent'&&data.consent)s.consent=true
  if(!s.consent)return
  const b=s.booking
  switch(key){
    case 'propose': {
      if(!s.slots.includes(data.slot)||!['none',...s.parents.map(p=>p.id)].includes(data.parent))return
      s.booking={slot:data.slot,parent:data.parent==='none'?null:data.parent,proposedBy:s.me.id,
        confirmed:true,paused:false,topic:0,help:false,ended:false}
      s.slots=s.slots.filter(slot=>slot!==data.slot)
      if(!s.slots.length)s.slots=days().filter(slot=>slot!==data.slot)
      s.mode=''
      break
    }
    case 'join':
    case 'reconnect':
      if(b?.confirmed&&!b.ended){s.inCall=true;s.interrupted=false}
      break
    case 'topic':
    case 'leave':
      if(s.inCall)s.overlay=key
      break
    case 'mute': if(s.inCall)s.muted=!s.muted;break
    case 'interrupt': if(s.inCall)s.interrupted=true;break
    case 'pickTopic':
      if(s.inCall&&topicsFor(s)[Number(value)])b.topic=Number(value)
      s.overlay=''
      break
    case 'leaveOnly':
      s.inCall=s.interrupted=s.muted=false
      s.overlay=''
      break
    case 'call':
      if(!s.inCall||!b||b.ended)break
      if(value==='pause'||value==='resume')b.paused=value==='pause'
      if(value==='help')b.help=true
      if(value==='end'){
        b.ended=true
        b.help=b.paused=false
        s.overlay=''
        s.inCall=s.interrupted=s.muted=false
        s.sessionsCompleted++
        s.report??={author:s.facilitator,issuedAt:new Date().toISOString(),revision:s.caseId+'-1',
          outlook:'uncertain',approvedFor:[],releasedFor:[]}
      }
      break
    case 'another':
    case 'personalise':
      if(b?.ended)s.mode=key
      break
    case 'home': s.mode='';break
    case 'learn':
      if(!b?.ended)break
      s.learning=exercises(s,data)
      s.mode=''
      break
    case 'report':
      if(s.report)s.overlay='report'
      break
    case 'allowReport':
    case 'revokeReport':
      if(!s.report||!['loan','grant'].includes(value))break
      const targets=new Set(s.report.approvedFor)
      if(key==='allowReport')targets.add(value)
      else targets.delete(value)
      s.report.approvedFor=[...targets]
      s.report.releasedFor=[...targets]
      break
    case 'downloadReport':
      if(s.report)exportReport({...s,report:advisory(s)},value,s.report.revision)
      break
  }
}

function tick(s){
  if(!s?.inCall||s.interrupted||s.booking?.paused||s.booking?.ended||s.closed)return
  s.conversationSeconds++
  const timer=document.getElementById('duration')
  if(timer)timer.textContent=elapsed(s.conversationSeconds)
}
globalThis.After={render,handle,tick}
