import {glyphs} from './glyphs.js'

// Local session only. Never put answers or drafts into web storage.
export const ui = {
  lang: localStorage.getItem('wifaqLanguage') === 'en' ? 'en' : 'ar',
  token: sessionStorage.getItem('wifaqSession'), state:null,
  accounts:[], accountsFailed:false, modal:'', mode:'', index:0,
  caseId:null, filter:'', search:'', page:0, inviteCodes:[],
  inCall:false, interrupted:false, muted:false, busy:false, retry:null
}
export const t=(ar,en)=>ui.lang==='ar'?ar:en
export const escape=value=>String(value??'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const local=obj=>escape(obj?.[ui.lang])
export const name=person=>`<bdi>${local(person?.name)}</bdi>`
export const role=(key,person)=>({participant:t('مشارك','Participant'),parent:t('وليّ أمر','Parent or guardian'),facilitator:t(person?.name?.ar==='نورة'?'المستشارة الأسرية':'المستشار الأسري','Facilitator')})[key]
export const icon=(key,size=20)=>key ? `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[key]||''}</svg>` : ''
export const next=()=>t('arrow-left','arrow-right')
export const back=()=>t('arrow-right','arrow-left')
export const btn=(action,label,k='',type='primary',extra='')=>`<button type="button" class="btn ${type}" data-act="${action}" ${extra}>${icon(k)}<span>${label}</span></button>`
export const submit=(label,k='',type='primary')=>`<button type="submit" class="btn ${type}">${icon(k)}<span>${label}</span></button>`
export const mini=(action,label,key)=>`<button type="button" class="mini" data-act="${action}" aria-label="${label}" title="${label}">${icon(key,21)}</button>`
export const chip=(label,k,kind='')=>`<span class="chip ${kind}">${icon(k,16)}${label}</span>`
export const note=(text,k='info',kind='')=>`<div class="note ${kind}">${icon(k,21)}<div>${text}</div></div>`
export const mark=key=>`<div class="mark">${icon(key,30)}</div>`
export const list=items=>`<div class="stack">${items.join('')}</div>`
export const radio=(group,val,label,checked=false,description='')=>`<label class="choice"><input type="radio" name="${group}" value="${val}" ${checked?'checked':''}><span>${label}${description?`<small>${description}</small>`:''}</span></label>`
export const check=(key,label,checked=false)=>`<label class="choice"><input name="${key}" type="checkbox" ${checked?'checked':''}><span>${label}</span></label>`
export const heading=(title,body='')=>`<h1>${title}</h1>${body?`<p>${body}</p>`:''}`
export const empty=()=>`<p class="subtle">${t('لا توجد مواعيد متاحة حاليًا. حاول لاحقًا.','No appointments available. Please try again later.')}</p>`
export function dateTime(slot){
  if(!slot)return ''
  const date = new Date(slot.replace(' ','T')+':00Z')
  if(isNaN(date))return escape(slot)
  return new Intl.DateTimeFormat(t('ar-AE','en-GB'),{weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'UTC',hour12:true}).format(date)
}
export const slotPicker=(slots,privateSession=false)=>slots.length ? `<label class="field">${t('الموعد بتوقيت الإمارات','Appointment · UAE time')}<select name="slot"><option value="">${privateSession?t('طلب تواصل دون موعد','Request contact without a time'):t('اختر موعدًا','Choose a time')}</option>${slots.map(slot=>`<option value="${escape(slot)}">${dateTime(slot)}</option>`).join('')}</select></label>`:empty()

export const demoLabel=()=>chip(t('تجربة توضيحية','Local demo'),'sparkles','peach')
export function top(){
  const s=ui.state
  return `<div class="wrap bar">
    <span class="logo"><img alt="" src="/mark.svg" width="42" height="38">${t('وِفــاق','Wifaq')}</span>
    ${s?`<div class="profile">${name(s.me)}<small>${role(s.me.role,s.me)}</small></div>`:`<nav><a href="#journey">${t('كيف يعمل وِفاق؟','How it works')}</a>${btn('privacy',t('الخصوصية','Privacy'),'','link')}</nav>`}
    <div class="actions">${s?mini('refresh',t('تحديث','Refresh'),'refresh-cw'):''}
    ${btn('lang',t('English','العربية'),'globe','link language',`lang="${t('en','ar')}"`)}
    ${s?btn('logout',t('خروج','Sign out'),'log-out','secondary signout'):btn('login',t('تسجيل الدخول','Sign in'),'user-round','secondary')}</div>
  </div>`
}

export function welcome(){
  const steps=[
    ['fingerprint',t('موافقة مستقلة','Independent consent'),t('نتحقّق من هوية كل طرف. يختار كلّ منكما المشاركة بنفسه وتوافق كل أسرة على حدة.','Each person verifies their identity and chooses freely whether to join. Each family responds separately.')],
    ['lock-keyhole',t('استعداد فردي','Private preparation'),t('اختر إجابة أو اكتبها بأسلوبك. يقارن المستشار الأسري الإجابات على انفراد دون تبادلها بينكما.','Choose an answer or write your own. Your facilitator compares both sets of answers privately. Neither of you sees the other’s answers.')],
    ['headset',t('حوار بإرشاد مختصّ','Guided conversation'),t('بعد موافقتكما، اتفقا على موعد المكالمة والحضور. يمكنكما طلب مساعدة مختصّ أو جلسة فردية.','When you both agree, choose a time and who will attend. You can ask a facilitator for help or book a private session.')]
  ]
  return `<section class="wrap welcome">
   <div class="hero">
     <figure><img fetchpriority="high" src="/assets/contemporary.webp" alt=""></figure>
     <div class="intro">
       ${chip(t('مقترح لبرنامج تجريبي في الإمارات','A proposed UAE pilot'),'sprout','sage')}
       <h1>${t('كلّ تفاهم <br>يبدأ بحوار','Understanding <br>starts with a talk')}</h1>
       <p>${t('خلال الخِطبة وقبل المَلْكة، يساعدكما وِفاق على مناقشة ما يهمّكما في الحياة الزوجية بهدوء وبموافقة الأسرتين.','For engaged couples in the UAE, Wifaq offers a space to talk about life together before the marriage contract, with both families’ approval.')}</p>
       <div class="actions">${btn('demo',t('ابدأ التجربة','Try the demo'),next(),'primary trailing') }${btn('redeem',t('لديّ دعوة','I have an invitation'),'key-round','link')}</div>
       <a class="judgeLink" href="/judge.html#${ui.lang}"><span>${icon('play',18)}</span>${t('عرض التحكيم · ٣ دقائق','3-minute judging mode')}${icon(t('chevron-left','chevron-right'),17)}</a>
     </div>
   </div>
   <div id="journey">
     <h2>${t('رحلتكما مع وِفاق','Your journey with Wifaq')}</h2>
     <div class="steps">${steps.map(([k,title,desc])=>`<article>${mark(k)}<h3>${title}</h3><p>${desc}</p></article>`).join('')}</div>
   </div>
   <footer><p>${t('نقترح التعاون مع «مديم» لاختبار وِفاق قبل عقد القِران في مسار قرض الزواج الميسّر في أبوظبي. ونقترح مسارًا منفصلًا لمنحة الزواج الاتحادية. لا يحمل أيّ من المقترحين اعتمادًا حكوميًا، ولا يفرض وِفاق التزامًا أو يحدّد الاستحقاق المالي.','We propose working with Medeem to test Wifaq before the marriage contract for the Abu Dhabi facilitated marriage loan. A separate proposal concerns the federal marriage grant. Neither proposal has government endorsement. Wifaq imposes no obligation and makes no financial eligibility decisions.')}</p>${btn('privacy',t('عن البرنامج والخصوصية','Programme and privacy'),'shield-check','link')}</footer>
  </section>`
}
export function privacy(){
 return `<p>${t('وِفاق للمخطوبين في الإمارات قبل عقد القِران. المشاركة اختيارية، وقرار الزواج لكما وحدكما. نبحث عن شركاء لاختبار المقترح دون اعتماد حكومي.','Wifaq is for engaged couples in the UAE before their marriage contract. Joining is voluntary. You decide whether to marry. This proposal seeks partners and has no government endorsement.')}</p>
 <h3>${t('إجاباتك وقرارك','Answers and decisions')}</h3><p>${t('تظلّ المسوّدة خاصة بك. لا يطّلع على إجاباتك غيرك إلا المستشار الأسري المكلّف بحالتكما بعد تأكيد المتابعة أو طلب الدعم. يقارن المستشار الأسري الإجابات على انفراد. لا يراها الطرف الآخر أو الأسرتان. يساعده نموذج أوّلي للذكاء الاصطناعي في اقتراح مواضيع للحوار.','Your draft stays private. Only your assigned facilitator can read and compare submitted answers once you confirm that you want to continue or request support. Your partner and both families cannot see your answers. A local AI prototype can suggest topics for their review.')}</p>
 <p>${t('يوقف الانسحاب المشاركة والوصول إلى الإجابات في وِفاق دون نشر الأسباب. لا يمكن استرجاع ما اطّلع عليه أحد سابقًا.','Withdrawal closes the case and stops access to answers in Wifaq without sharing a reason. It cannot undo what someone has already seen.')}</p>
 <h3>${t('حدود الخصوصية','Privacy limits')}</h3><p>${t('تُحجب بيانات التواصل، لكن قد يحدث تسجيل خارجي أو تبادل للبيانات. الإشراف الآلي وطلب المساعدة هنا محاكاة.','Contact details stay hidden, though external recording and contact sharing remain possible. AI moderation and help requests are simulated.')}</p>
 ${globalThis.WIFAQ_SHOWCASE?'':`<p>${t('الصوت المباشر اختياري ويحتاج إذن الميكروفون. لا يستمع إليه مستشار أسري أو نظام آلي. قد يظهر عنوان الشبكة للمدعوين.','Live audio is optional and requires microphone permission. No facilitator or AI monitors the audio. Your IP address may be visible to attendees.')}</p>`}
 ${note(t('هذه تجربة توضيحية. استخدم بيانات خيالية فقط. لا تُرسل دعوات فعلية.','Demonstration only. Use fictional details. No external invitations are sent.'),'info','peach')}`
}

export function signIn(type){
 const invited=type==='redeem'
 if(type==='demo')return `<p>${t('اختر حسابًا خياليًا. سجّل الخروج للتبديل بين الأدوار. تُحفظ اختياراتك عند التبديل.','Choose a fictional account. Sign out to switch roles. Each person’s progress is saved separately.')}</p>
 ${ui.accountsFailed ? btn('loadAccounts',t('تعذّر التحميل. أعد المحاولة','Couldn’t load accounts. Retry'),'refresh-cw','secondary') : ui.accounts.length ? list(ui.accounts.map((person,i)=>btn('as:'+i,`${name(person)}<small>${role(person.role,person)}</small>`,person.role==='facilitator'?'headset':person.role==='parent'?'users-round':'user-round','account secondary'))) : note(t('لا توجد حسابات تجريبية هنا. استخدم اسم المستخدم.','No demo accounts are available. Use your username.'))}
 ${btn('login',t('تسجيل الدخول باسم المستخدم','Sign in with username'),'key-round','link')}`
 return `<p>${invited?t('استخدم رمز الدعوة المخصّص لك مرة واحدة لإنشاء حساب. استخدم بيانات خيالية في هذه التجربة.','Create your account with the single-use code assigned to you. Use fictional details for this demo.'):t('ادخل إلى مساحتك الخاصة بحسابك في وِفاق.','Sign in to your personal Wifaq space.')}</p>
 <form data-form="${type}" novalidate>
 ${invited?`<label class="field">${t('رمز الدعوة','Invitation code')}<input name="code" dir="ltr" autocomplete="one-time-code" autocapitalize="off" maxlength="180"></label>`:''}
 <label class="field">${t('اسم المستخدم','Username')}<input name="username" dir="ltr" maxlength="32" autocomplete="username" autocapitalize="off" spellcheck="false">${invited?`<small>${t('٣ إلى ٣٢ حرفًا إنجليزيًا أو رقمًا أو شرطة سفلية.','3–32 letters (A–Z), numbers or underscores.')}</small>`:''}</label>
 <label class="field">${t('كلمة المرور','Password')}<input type="password" name="password" dir="auto" maxlength="128" autocomplete="${invited?'new-password':'current-password'}">${invited?`<small>${t('١٠ أحرف على الأقل.','At least 10 characters.')}</small>`:''}</label>
 ${submit(invited?t('إنشاء حساب','Create account'):t('تسجيل الدخول','Sign in'),next(),'primary trailing')}
 </form>
 <div class="actions">${invited?btn('login',t('لديّ حساب','I have an account'),'user-round','link'):btn('redeem',t('لديّ دعوة','I have an invitation'),'key-round','link')}${btn('demo',t('حسابات التجربة','Demo accounts'),'users-round','link')}</div>`
}
