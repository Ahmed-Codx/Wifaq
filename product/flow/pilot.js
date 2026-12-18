'use strict';
const catalog=__QUESTIONS__;
let lang=location.hash==='#ar'?'ar':localStorage.getItem('pilot-language')||'en',auth={},data=null,caseId='',answers={},qi=0,view='',busy=false,returnCode='',invites=null,rtc=null;
let invite=new URLSearchParams(location.hash.slice(1)).get('join')||'';
if(invite)history.replaceState(null,'',location.pathname);
const $=s=>document.querySelector(s),t=(en,ar)=>lang==='ar'?ar:en,e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(act,en,ar,secondary=false)=>`<button data-action="${act}" class="${secondary?'secondary':''}">${t(en,ar)}</button>`;
const label=q=>t(q.text,q.ar),opts=q=>lang==='ar'?q.optionsAr:q.options;
const relevant=()=>catalog.filter(q=>!q.show_if||answers.q1?.value!==0).map(q=>participantQuestion(q,auth.member?.gender,false));
const name=id=>id==='adviser'?t('Family adviser','المستشار الأسري'):data?.case.members.find(m=>m.id===id)?.name||t('Waiting for participant','بانتظار المشارك');
const errorText=code=>({relay:t('The audio relay is unavailable. Try again shortly.','خدمة ترحيل الصوت غير متاحة. حاول مجددًا بعد قليل.'),
 address:t('Enter another person’s ChatGPT email.','أدخل بريد حساب ChatGPT الخاص بالشخص الآخر.'),
 duplicate:t('Check existing invitations. A maximum of 20 advisers can be listed.','راجع الدعوات الموجودة. الحد الأقصى ٢٠ مستشارًا.'),
 unavailable:t('This assignment is no longer available. Refresh the list.','تغيّر الإسناد. يرجى تحديث القائمة.'),
 capacity:t('The pilot supports up to 20 cases.','الحد الأقصى للتجربة ٢٠ حالة.'),
 signin:t('Please sign in.','يرجى تسجيل الدخول.'),permission:t('This account cannot open this case.','هذا الحساب غير مخوّل بفتح هذه الحالة.'),invite:t('This invitation has expired or was already used. Ask your adviser for a new case.','انتهت الدعوة أو استُخدمت. اطلب دعوة جديدة من المستشار.'),login:t('Check your private return code.','تحقق من رمز العودة الخاص بك.'),rate:t('Please wait a minute and try again.','يرجى الانتظار دقيقة ثم المحاولة.'),incomplete:t('Answer every visible question before submitting.','تجب الإجابة عن جميع الأسئلة الظاهرة قبل الإرسال.'),consent:t('Both questionnaires and both participants’ consent and parent approvals are required.','يلزم إرسال الاستبيانين وموافقة الطرفين وتأكيد موافقة ولي أمر كل طرف.'),locked:t('This step is locked. Refresh to see the latest state.','هذه الخطوة مقفلة. حدّث الصفحة لرؤية الحالة الحالية.'),session:t('The session has changed or ended.','تغيّرت الجلسة أو انتهت.')})[code]||t('Could not save. Please try again.','تعذّر الحفظ. حاول مجددًا.');
async function api(route,body){const response=await fetch('/api/pilot'+route,{signal:AbortSignal.timeout(15000),method:body?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})});const r=await response.json();if(!response.ok)throw Object.assign(Error(errorText(r.error)),{status:response.status});return r}
function shell(content){document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';$('#language').textContent=t('العربية','English');$('#logout').hidden=!auth.role;$('#logout').textContent=t('Sign out','تسجيل الخروج');document.body.dataset.theme=auth.role==='adviser'?'premium':auth.member?.gender==='M'?'heritage':'contemporary';$('#app').innerHTML=content+'<p id="error" role="alert"></p>';syncInbox()}
const notice=()=>`<details class="notice"><summary>${t('Privacy and AI in this trial','الخصوصية والذكاء الاصطناعي في التجربة')}</summary>
 <p>${t('Only the assigned adviser can view submitted answers. The owner can change your adviser. Your partner cannot see your answers. Your adviser may share the overall alignment percentage and topic summary with both of you. The adviser’s device compares choices, ranks topics and interprets custom responses. Health questions and private requests stay out of this analysis.','يرى المستشار المعيّن وحده إجاباتك المرسلة ولا يراها الطرف الآخر. يمكن لمالك المنصة تغيير المستشار. ويمكن للمستشار نشر نسبة التقارب العامة وملخص المواضيع للطرفين. يقارن جهاز المستشار الاختيارات ويرتّب المواضيع ويقترح تفسيرًا للإجابات المكتوبة. تُستثنى أسئلة الصحة وطلبات الخصوصية من التحليل.')}</p>
 <p>${t('The homepage counts cases, registered participants, people who open the final report and survey responses. It shows average ratings after three responses, without names or individual answers.','تعرض الصفحة الرئيسية عدد الحالات والمشاركين المسجّلين ومن فتحوا التقرير النهائي وعدد التقييمات. يظهر متوسط التقييمات بعد ثلاث مشاركات، دون أسماء أو إجابات فردية.')}</p>
 <p>${t('Speech analysis needs separate permission from both people each session. No audio or transcript is saved by Wifaq. Cases expire after 30 days and are deleted on the next private request. The site owner can delete your case sooner.','يتطلب تحليل الصوت موافقة مستقلة من الطرفين لكل جلسة. لا يحفظ وِفاق الصوت أو النص. تنتهي الحالات بعد ٣٠ يومًا وتُحذف عند الطلب الخاص التالي، ويمكن لمالك المنصة حذفها قبل ذلك.')}</p></details>`
function adviserEntry(){
 const switchAccount=`<p><a target="_top" href="/signout-with-chatgpt?return_to=%2Fadviser">${t('Switch ChatGPT account','تغيير حساب ChatGPT')}</a></p>`
 if(auth.pendingAdviser)return `<section><h2>${t('You’re invited to be a family adviser','دعوة للعمل كمستشار أسري')}</h2>
  <p>${t('You can review submitted answers, lead sessions and share reports for couples assigned to you. Keep their information confidential. The owner can review your activity and revoke access.','يمكنك مراجعة الإجابات المرسلة وإدارة الجلسات وإصدار التقارير للحالات المسندة إليك. حافظ على سرية المعلومات. يمكن للمالك مراجعة سجل النشاط وإلغاء صلاحياتك.')}</p>
  ${button('accept-adviser','Accept invitation','قبول الدعوة')}${switchAccount}</section>`
 if(auth.signedIn)return `<p class="notice">${t('This ChatGPT account has no adviser access. Ask the owner to invite the email you use for ChatGPT.','لا يملك هذا الحساب صلاحية المستشار. اطلب من المالك دعوة البريد المستخدم في حساب ChatGPT.')}</p>${switchAccount}`
 return `<p>${t('Sign in with the owner’s ChatGPT account or the account the owner invited.','سجّل الدخول بحساب المالك في ChatGPT أو بالحساب الذي دعاه المالك.')}</p><a class="button" target="_top" href="/signin-with-chatgpt?return_to=%2Fadviser">${t('Adviser sign-in','دخول المستشار الأسري')}</a>`
}
function entry(){view='entry';const adviser=location.pathname==='/adviser';shell(`<div class="narrow"><div class="eyebrow">${t('Private pilot','التجربة الخاصة')}</div><h1>${adviser?t('Your adviser workspace','مساحتك كمستشار أسري'):invite?t('Your private profile','ملفك الخاص'):t('Welcome back','أهلًا بعودتك')}</h1>${adviser?`${adviserEntry()}<p><a href="/private">${t('Participant sign-in','دخول المشارك')}</a></p>`:invite?`<form data-form="join"><label>${t('First name or nickname','الاسم الأول أو اسم مستعار')}<input name="name" maxlength="40" required autocomplete="given-name"></label><label>${t('Gender','الجنس')}<select name="gender" required><option value="">${t('Choose','اختر')}</option><option value="M">${t('Male','ذكر')}</option><option value="F">${t('Female','أنثى')}</option></select></label>${notice()}<label><input type="checkbox" name="consent" required>${t('I am 18 or older. I agree to the assigned adviser reviewing my submitted answers and using on-device AI to compare them. The owner may reassign my case.','عمري ١٨ سنة أو أكثر. أوافق على مراجعة المستشار المعيّن لإجاباتي المرسلة ومقارنتها بالذكاء الاصطناعي على جهازه. يمكن لمالك المنصة تغيير المستشار. ويمكن للمستشار نشر نسبة التقارب العامة وملخص المواضيع للطرفين.')}</label><button>${t('Create my account','إنشاء حسابي')}</button></form>`:`<p>${t('Use your private return code. For a new account, ask your adviser for your own invitation.','استخدم رمز العودة الخاص بك. للحساب الجديد، اطلب دعوتك الخاصة من المستشار.')}</p><form data-form="login"><label>${t('Private return code','رمز العودة الخاص')}<input name="code" required autocomplete="off" spellcheck="false" dir="ltr" maxlength="48"></label><button>${t('Sign in','دخول')}</button></form><p><a href="/adviser">${t('Adviser sign-in','دخول المستشار الأسري')}</a></p>`}</div>`)}
let revision=0
async function loadCase(id,render=true){
 const rev=++revision
 if(caseId!==id){stopAudio();resetDesk()}
 caseId=id
 const next=await api('/case?caseId='+encodeURIComponent(id))
 if(rev!==revision||caseId!==id)return
 if(rtc&&rtc.epoch!==next.case.active)stopAudio()
 data=next
 if(auth.role==='participant')answers=data.self.answers
 if(!data.case.speechAllowed)revokeSpeech()
 if(render)dashboard()
}
function invitationCard(){return `<section><h2>${t('Send separately · each invitation works once','أرسل كل دعوة منفصلة · تُستخدم مرة واحدة')}</h2><p class="muted">${t('Invitations expire after 7 days. These links are shown only now.','تنتهي الدعوات بعد ٧ أيام. تظهر الروابط الآن فقط.')}</p>${invites.invites.map((s,i)=>`<label>${t('Participant','المشارك')} ${i+1}<span class="code">${e(location.origin+'/join#join='+s)}</span></label>${button('copy:'+i,'Copy invitation','نسخ الدعوة',true)}`).join('')}${button('dismiss-invites','I saved the invitations','حفظت الدعوات',true)}</section>`}
function dashboard(){
 view='dashboard'
 const c=data.case,adviser=auth.role==='adviser'
 const people=`<div class="memberStrip">${c.members.map(m=>`<section><div class="spread"><h2>${e(m.name||t('Invitation pending','بانتظار المشاركة'))}</h2><span class="status">${m.submitted?t('Submitted','تم الإرسال'):t('Pending','قيد الانتظار')}</span></div><p>${m.consent?t('Consent given','تمت الموافقة'):t('Consent pending','بانتظار الموافقة')} · ${m.guardian?t('Parent approval declared','تم إقرار موافقة ولي الأمر'):t('Parent approval pending','بانتظار موافقة ولي الأمر')}</p></section>`).join('')}</div>`
 const banner=`<div class="caseHeading">${adviser?button('cases','All cases','جميع الحالات',true):''}<h1>${e(adviser?c.label:auth.member.name)}</h1>
 <span class="status">${c.closed?t('Report issued','صدر التقرير'):c.active?t('In session','الجلسة نشطة'):c.ready?t('Ready to start','جاهز للبدء'):t('Preparing','قيد التحضير')} · ${e(c.id.slice(0,8))}</span></div>`
 const secret=returnCode?`<section><h2>${t('Save your private return code','احفظ رمز العودة الخاص بك')}</h2><p>${t('Keep this code secret. You will only see it once.','احتفظ بالرمز سرًا. يظهر مرة واحدة فقط.')}</p><span class="code">${e(returnCode)}</span><div class="actions">${button('copy:code','Copy code','نسخ الرمز')}${button('saved-code','I saved my code','حفظت الرمز',true)}</div></section>`:''
 const report=c.report?`<section><h2>${t('Shared adviser report','تقرير المستشار المشترك')}</h2><div class="report">${e(c.report)}</div><p class="muted">${t('The decision remains with both of you.','القرار لكما وحدكما.')}</p></section>`:''
 shell(banner+secret+report+(!adviser?chemistryPanel(false):'')+(!c.active&&!c.closed?people:'')+(adviser?adviserPanel():c.active?sessionPanel():c.closed?surveyForm():participantPanel())+notice())
 recordFinalStep()
 if(c.active){renderSpeakers();if(rtc)updateAudioStatus(rtc)}
}
// A report may arrive by background polling. Only acknowledge it when this
// participant's final screen is actually visible. Retry on the next refresh.
let finalStepPending=false
async function recordFinalStep(){
 if(finalStepPending||document.hidden||view!=='dashboard'||auth.role!=='participant'||
    !data?.case.closed||data.self.finalSeen||!$('[data-form=survey]'))return
 const self=data.self
 finalStepPending=true
 try{await api('/final-step',{caseId});self.finalSeen=true}
 catch{}finally{finalStepPending=false}
}
document.addEventListener('visibilitychange',recordFinalStep)
function participantPanel(){const s=data.self,c=data.case;return `${!s.submitted?`<section><h2>${t('Your private questionnaire','استبيانك الخاص')}</h2><p>${t('One question at a time. You can write your own answer or choose to discuss it privately.','سؤال واحد في كل مرة. يمكنك كتابة إجابتك أو اختيار مناقشتها على انفراد.')}</p>${button('question','Continue questionnaire','متابعة الاستبيان')}</section>`:`<p class="notice">${t('Your answers have been submitted privately to the adviser. Your partner cannot view them.','أُرسلت إجاباتك للمستشار بشكل خاص. لا يستطيع الطرف الآخر الاطّلاع عليها.')}</p>`}${!c.closed?`<form data-form="consent" class="card"><h2>${t('Before a session','قبل الجلسة')}</h2>${c.assignment&&!s.consent?`<p class="notice">${t('Your adviser has changed. Confirm your consent and parent or guardian approval for the new adviser.','تغيّر المستشار المعيّن. أكّد موافقتك وموافقة وليّ أمرك على الجلسة مع المستشار الجديد.')}</p>`:''}<label><input type="checkbox" name="consent" ${s.consent?'checked':''} ${c.active?'disabled':''}>${t('I freely agree to a conversation with my partner and adviser.','أوافق بحرية على الحوار مع الطرف الآخر والمستشار الأسري.')}</label><label><input type="checkbox" name="guardian" ${s.guardian?'checked':''} ${c.active?'disabled':''}>${t('My parent or guardian has approved this conversation.','وافق والدي أو ولي أمري على هذا الحوار.')}</label><p class="muted">${t('Wifaq records your declaration without independently verifying parent approval.','يُسجّل هذا إقرارك، ولم يتحقق وِفاق بشكل مستقل من موافقة ولي الأمر.')}</p>${!c.active?`<button>${t('Save consent','حفظ الموافقة')}</button>`:''}</form>`:''}${!c.active&&!c.closed?`<p>${t('Your adviser can start once both people submit and all approvals are recorded. This page updates automatically.','يستطيع المستشار البدء بعد إرسال الاستبيانين وتسجيل الموافقات. تتحدث الصفحة تلقائيًا.')}</p>`:''}`}
/* PILOT_MODULES */
function answerText(q,a){return !a?t('Not submitted','لم تُرسل'):a.value==='custom'?a.custom:opts(q)[a.value]||''}

function question(){view='question';const qs=relevant();qi=Math.min(qi,qs.length-1);const q=qs[qi];shell(`<div class="narrow"><small>${qi+1} / ${qs.length} · ${t('Only your adviser sees your submitted answers','يرى المستشار وحده إجاباتك المرسلة')}</small><progress value="${qi}" max="${qs.length}"></progress><h1 id="questionTitle" tabindex="-1">${e(label(q))}</h1><div class="choices">${opts(q).map((s,i)=>`<button class="choice" data-action="answer:${i}" aria-pressed="${answers[q.id]?.value===i}">${e(s)}</button>`).join('')}</div><details><summary>${t('Write my own answer','أكتب إجابتي')}</summary><form data-form="custom"><label class="offscreen" for="customAnswer">${t('Your answer','إجابتك')}</label><textarea id="customAnswer" name="custom" maxlength="500" required>${answers[q.id]?.value==='custom'?e(answers[q.id].custom):''}</textarea><button>${t('Save and continue','حفظ ومتابعة')}</button></form></details><p>${button('private-answer','Discuss privately with adviser','أناقشه مع المستشار على انفراد',true)}</p><div class="actions">${qi>0?button('previous','Previous','السابق',true):''}${button('dashboard','Save and leave','حفظ وخروج',true)}</div></div>`);$('#questionTitle').focus({preventScroll:true})}
async function saveAnswer(value,custom){const q=relevant()[qi],next={...answers,[q.id]:{value,...(custom?{custom}:{})}};if(q.id==='q1'&&value===0)delete next.q2;await api('/answers',{caseId,answers:next});answers=next;data.self.answers=next;if(qi>=relevant().length-1)review();else{qi++;question()}}
function review(){view='review';shell(`<h1>${t('Review before submitting','مراجعة الإجابات قبل الإرسال')}</h1><p>${t('Only your adviser receives these answers. After submission, they are locked for this trial.','يتلقى المستشار وحده هذه الإجابات. تُقفل بعد إرسالها لهذه التجربة.')}</p>${relevant().map((q,i)=>`<section><b>${e(label(q))}</b><p>${e(answerText(q,answers[q.id]))}</p><button class="secondary edit" data-action="edit:${i}">${t('Edit','تعديل')}</button></section>`).join('')}${button('submit-answers','Submit privately to adviser','إرسال خاص للمستشار')}`)}
function surveyForm(){return `<form data-form="survey" class="card"><h2>${t('Your feedback','رأيك')}</h2><p class="muted">${t('Optional. Your rating contributes to public averages after three people respond. Your name and questionnaire answers stay private.','التقييم اختياري. يدخل تقييمك في المتوسطات المنشورة بعد مشاركة ثلاثة أشخاص. يبقى اسمك وإجابات استبيانك سرّية.')}</p>${[['rating','How much did you like Wifaq?','ما مدى إعجابك بوِفاق؟'],['community','Could this work in our community?','هل يمكن أن ينجح في مجتمعنا؟']].map(([k,en,ar])=>`<label>${t(en,ar)}<select name="${k}" required><option value="">${t('Choose out of 10','اختر من ١٠')}</option>${Array.from({length:10},(_,i)=>`<option ${data.self[k]===i+1?'selected':''}>${i+1}</option>`).join('')}</select></label>`).join('')}<button>${data.self.rating?t('Update feedback','تحديث الرأي'):t('Save feedback','حفظ الرأي')}</button></form>`}
function sessionPanel(){
 return `<section class="room"><div class="eyebrow">${t('Live session','الجلسة المباشرة')}</div><h2>${e(data.case.topic)}</h2>
 <div class="audioGrid" id="speakers"></div>
 <div class="actions">${button(rtc?'stop-audio':'join-audio',rtc?'Leave audio':'Join with microphone',rtc?'مغادرة الصوت':'الانضمام بالميكروفون')}
 ${rtc?button('enable-sound','Enable sound','تفعيل الصوت',true)+button('reconnect-audio','Reconnect audio','إعادة الاتصال بالصوت',true)+button('mute',rtc.muted?'Unmute':'Mute',rtc.muted?'تشغيل الميكروفون':'كتم الميكروفون',true):''}
 ${auth.role!=='adviser'?button('withdraw','Stop this session','إيقاف الجلسة',true):''}</div>
 <p id="audioStatus" role="status"></p>${!rtc?`<p class="muted">${t('Join with your microphone, then check the connection status below each person.','انضم بالميكروفون ثم تحقق من حالة الاتصال أسفل اسم كل مشارك.')}</p>`:''}
 ${auth.role==='participant'?permissionPanel():''}</section>`
}
function renderSpeakers(){if(!$('#speakers'))return;$('#speakers').innerHTML=['adviser',...data.case.members.map(m=>m.id)].map(id=>`<div class="speaker" data-speaker="${e(id)}"><span class="orb" aria-hidden="true"></span><span>${e(name(id))}<small>${audioPeerStatus(id)}</small></span></div>`).join('')}
async function initialize(){try{auth=await api('/me');if(auth.role==='adviser'){if(invite){throw Error(t('You are signed in as the adviser. Open this participant invitation on the participant’s own device.','أنت مسجل كمستشار. افتح هذه الدعوة على جهاز المشارك نفسه.'))}await cases()}else if(auth.pendingAdviser&&location.pathname==='/adviser')entry();else if(auth.member)await loadCase(auth.member.caseId);else entry()}catch(err){shell(`<h1>${t('Wifaq private pilot','تجربة وِفاق الخاصة')}</h1><p id="error">${e(err.message)}</p>`)}}
$('#language').onclick=()=>{lang=lang==='en'?'ar':'en';localStorage.setItem('pilot-language',lang);if(view==='entry')entry();else if(view==='cases')cases().catch(showError);else if(view==='question')question();else if(view==='review')review();else if(view==='compare'){prepareDesk(data.case);compare()}else dashboard()};
$('#logout').onclick=async()=>{revision++;stopAudio();resetDesk();data=null;caseId='';answers={};returnCode='';invites=null;shell('');clearInbox();await api('/logout',{}).catch(showError);if(auth.role==='adviser')location.href='/signout-with-chatgpt?return_to=%2Fadviser';else{auth={};data=null;caseId='';entry()}};
function showError(err){if($('#error'))$('#error').textContent=err.message}
async function guarded(f){if(busy)return;busy=true;document.body.setAttribute('aria-busy','true');try{await f()}catch(err){showError(err)}finally{busy=false;document.body.removeAttribute('aria-busy')}}
document.addEventListener('submit',event=>{const f=event.target.closest('[data-form]');if(!f)return;event.preventDefault();const v=Object.fromEntries(new FormData(f));guarded(async()=>{switch(f.dataset.form){case'join':{const r=await api('/register',{invite,name:v.name,gender:v.gender,consent:v.consent==='on'});returnCode=r.returnCode;invite='';return initialize()}case'login':await api('/login',{code:v.code.trim()});return initialize();case'create':invites=await api('/cases',{label:v.label});return cases();case'custom':return saveAnswer('custom',v.custom.trim());case'consent':await api('/consent',{caseId,assignment:data.case.assignment,consent:v.consent==='on',guardian:v.guardian==='on'});return loadCase(caseId);case'session':await api('/session',{caseId,action:data.case.active?'topic':'start',epoch:data.case.active,topic:v.topic});return loadCase(caseId);case'report':await api('/report',{caseId,report:v.report});return loadCase(caseId);case'survey':await api('/survey',{caseId,rating:Number(v.rating),community:Number(v.community)});await loadCase(caseId);$('#error').textContent=t('Feedback saved. Thank you.','حُفظ رأيك. شكرًا لك.');return;default:return inboxSubmit(f.dataset.form,v)}})});
document.addEventListener('click',event=>{const b=event.target.closest('[data-action]');if(!b)return;guarded(async()=>{const [act,id]=b.dataset.action.split(':');switch(act){
 case'accept-adviser':await api('/accept-adviser',{});return initialize()
 case'copy':{
  const str=id==='code'?returnCode:location.origin+'/join#join='+invites.invites[Number(id)]
  try{await navigator.clipboard.writeText(str);b.textContent=t('Copied','تم النسخ')}
  catch{b.textContent=t('Select the text above to copy','حدّد النص أعلاه لنسخه')}
  return
 }
 case'allow-speech':case'deny-speech':
  if(act==='deny-speech')stopAudio()
  await api('/speech',{caseId,epoch:data.case.active,allow:act==='allow-speech'})
  return loadCase(caseId)
 case'enable-ai':return enableSpeech()
 case'disable-ai':detachSpeech();return updateSpeechPanel()
 case'focus':case'earlier':case'later':case'inspect':case'use-topic':return guideAction(act,id)
 case'case':return loadCase(id);case'cases':stopAudio();return cases();case'dashboard':window.scrollTo(0,0);return dashboard();case'dismiss-invites':invites=null;return cases();case'saved-code':returnCode='';return dashboard();case'question':qi=relevant().findIndex(q=>!answers[q.id]);return qi===-1?review():question();case'answer':return saveAnswer(Number(id));case'private-answer':return saveAnswer('custom',t('I prefer to discuss this privately with the adviser.','أفضل مناقشة هذا على انفراد مع المستشار.'));case'previous':qi--;return question();case'edit':qi=Number(id);return question();case'submit-answers':await api('/answers',{caseId,answers,submit:true});return loadCase(caseId);case'compare':return compare();case'end-session':stopAudio();await api('/session',{caseId,action:'end',epoch:data.case.active});return loadCase(caseId);case'delete-case':if(!confirm(t('Permanently delete this case, answers and sign-ins?','هل تريد حذف الحالة والإجابات وبيانات الدخول نهائيًا؟')))return;await api('/delete',{caseId});return cases();case'withdraw':stopAudio();await api('/withdraw',{caseId});return loadCase(caseId);case'refresh':return loadCase(caseId);case'publish-chemistry':
  if(!$('#chemistryConfirm')?.checked)throw Error(t('Confirm that you reviewed the summary before publishing.','أكّد مراجعة الملخص قبل نشره.'))
  await api('/chemistry',{caseId,publish:true});return loadCase(caseId)
 case'hide-chemistry':
  await api('/chemistry',{caseId,publish:false});return loadCase(caseId)
 case'enable-sound':return enableCallSound();case'reconnect-audio':stopAudio();return joinAudio();case'join-audio':return joinAudio();case'stop-audio':stopAudio();return dashboard();case'mute':rtc.muted=!rtc.muted;rtc.stream.getAudioTracks().forEach(t=>t.enabled=!rtc.muted);return dashboard();default:return inboxAction(act,id)}})});
let polling=false
async function refreshCase(){
 if(busy||polling||!caseId||!data||!['dashboard','compare'].includes(view))return
 const id=caseId,rev=revision
 polling=true
 try{
  const result=await api('/case?caseId='+encodeURIComponent(id))
  if(rev!==revision||busy||caseId!==id||!['dashboard','compare'].includes(view))return
  const changedEpoch=result.case.active!==data.case.active
  if(changedEpoch)stopAudio()
  const signature=c=>JSON.stringify([c.assignment,c.topic,c.active,c.closed,c.ready,c.report,c.chemistryPublished,c.chemistryNeedsUpdate,c.chemistryTime,c.chemistry,c.speechAllowed,c.members.map(m=>[m.name,m.submitted,m.consent,m.guardian])])
  const update=signature(result.case)!==signature(data.case)||result.self?.speechConsent!==data.self?.speechConsent
  data=result
  if(!data.case.speechAllowed)revokeSpeech()
  if(changedEpoch||update&&view==='dashboard')dashboard()
  else recordFinalStep()
 }catch(err){
  if(rev!==revision||id!==caseId)return
  if([401,403].includes(err.status)){
   revision++;stopAudio();resetDesk();clearInbox()
   data=invites=null;caseId='';answers={};returnCode='';auth={};entry()
   await initialize()
  }
  showError(err)
 }finally{polling=false}
}
setInterval(refreshCase,4200)
window.addEventListener('pagehide',stopAudio);
initialize();
