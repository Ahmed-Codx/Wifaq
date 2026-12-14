// One tab holds the entire rehearsal, including the simulated role switches.
const $ = s=>document.querySelector(s)
const sheet=$('#sheet')
const day=86400000
const key='wifaq-journey-2.0.1'
const fresh=()=>({screen:'start',id:'B',lang:ui.lang,db:Matching.seed(questions),offset:0,first:'',draft:{},priorities:{},i:0})
let model=fresh()
try { const saved=JSON.parse(sessionStorage.getItem(key)); if(saved?.db) model=saved } catch {}
if(['#en','#ar'].includes(location.hash)) model.lang=location.hash.slice(1)
const now=()=>Date.now()+model.offset
const me=()=>model.db.users[model.id]
const other=()=>model.id==='B'?'A':'B'
const known=()=>model.route==='known'
const person=id=>model.db.users[id]
const current=()=>model.db.cases[me().caseId]
const visible=answers=>questions.filter(q=>q.id!=='q2'||answers.q1!==0)
const qlist=()=>visible(model.draft)
const qs=()=>qlist()[model.i]
const storeState=()=>{try{sessionStorage.setItem(key,JSON.stringify(model))}catch{}}
const bi=(ar,en)=>({ar,en})
const subjects={
 home:bi('السكن','Housing'),work:bi('عمل الزوجة','Wife’s work'),kids:bi('الأطفال','Children'),faith:bi('الدين والقيم','Faith & values'),
 money:bi('المال','Finances'),fam:bi('دور الأسرة','Family involvement'),life:bi('نمط الحياة','Lifestyle'),pers:bi('الشخصية','Personality'),int:bi('الاهتمامات','Interests')
}
const topic=k=>local(subjects[k])
const sections={
 about_you:bi('عن نفسك','About you'),health:bi('الصحة والدعم','Health & support'),what_you_accept:bi('تفضيلاتك في الشريك','Partner preferences'),home_location:bi('السكن والموقع','Home & location'),
 work_money:bi('العمل والمال','Work & finances'),children:bi('الأطفال','Children'),family:bi('الأسرة','Family'),faith_values:subjects.faith,lifestyle:subjects.life,personality_interests:bi('الشخصية والاهتمامات','Personality & interests')
}
const section=k=>local(sections[k])
const levels={dealbreaker:bi('أساسي','Essential'),important:bi('مهم','Important'),normal:bi('عادي','Normal'),flexible:bi('مرن','Flexible')}
const city=p=>t(['أبوظبي','دبي','الشارقة','عجمان','أم القيوين','رأس الخيمة','الفجيرة'][Matching.emirates.indexOf(p.emirate)],p.emirate)
const ask=q=>escape(t(q.ar,q.text))
const options=q=>t(q.optionsAr,q.options)
function answer(q,p){
 const x=p.answers[q.id]
 return x==null?'—':x.other?`<bdi dir="auto">${escape(x.other)}</bdi>`:(Array.isArray(x)?x:[x]).map(n=>escape(options(q)[n])).join(t('، ', ', '))
}
const demoName=p=>p.gender==='F'?bi('مريم','Maryam'):bi('خالد','Khalid')
const partnerName=p=>known()?bi(model.first,model.first):p.id==='A'||p.id==='B'?demoName(p):
 p.gender==='F'?bi('سارة','Sara'):bi('راشد','Rashid')
const plus=(act,title,ico=next(),more='')=>btn(act,title,ico,'primary trailing',more)
const link=(act,title,ico='')=>btn(act,title,ico,'link')
const goBack=(act,title=t('السابق','Back'))=>link(act,title,back())
const sample=()=>t('بيانات خيالية','Sample data')
const details=(title,body,attrs='')=>`<details ${attrs}><summary>${title}</summary>${body}</details>`
const chevron=()=>icon(t('chevron-left','chevron-right'))
const fold=body=>details(t('التفاصيل','Details'),body)
const row=(a,b)=>`<div class="line"><span>${a}</span><b>${b}</b></div>`
const date=n=>new Intl.DateTimeFormat(t('ar-AE','en-GB'),{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Dubai'}).format(new Date(n))
const privacy=()=>t('بعد الإرسال، تقرأ المستشارة الأسرية الاستبيان كاملًا. يرى الطرف الآخر نبذة مختصرة فقط.','After submission, your adviser can review the questionnaire. The other person sees a short profile only.')
const cta=(action,k,label,small)=>`<button class="path" data-act="${action}">${mark(k)}<span><b>${label}</b><small>${small}</small></span>${chevron()}</button>`
function start(){
 return `<div class="wrap doorstep">
 <div class="entry">
 <div class="eyebrow">${t('رحلتك مع وِفاق','Your journey with Wifaq')}</div>
 <h1>${t('هل في بالك <br>شخص للزواج؟','Do you have<br>someone in mind?')}</h1>
 <div class="paths">
 ${cta('route:known','users-round',t('نعم، لديّ شخص في بالي','I have someone in mind'),t('أبدأ باسمه الأوّل','Start with their first name'))}
 ${cta('route:find','sparkles',t('أريد مساعدة في إيجاد شريك','Help me find someone'),t('أطّلع على ترشيحات تناسب أولوياتي','See introductions based on my priorities'))}
 </div>
 <div class="quiet">${icon('shield-check',18)}${t('تجربة خاصة ببيانات خيالية فقط','Private preview · Use fictional details only')}</div>
 </div>
 <figure class="portico"><img src="${art.majlis}" alt=""></figure></div>`
}
function registration(){
 const p=me()
 return `${chip(t('محاكاة الهوية الرقمية','Simulated UAE PASS'),'fingerprint','sage')}
 ${heading(t('التسجيل في وِفاق','Register with Wifaq'))}
 <form data-form="register" autocomplete="off">
 ${known()?`<label class="field">${t('الاسم الأول للشخص الذي في بالك','Their first name')}<input name="first" required maxlength="32" dir="auto" value="${escape(model.first)}" placeholder="${t('مثال خيالي','Fictional example')+' · '+local(demoName(person(other())))}"><small>${t('للتجربة فقط. لن نرسل دعوة فعلية.','For this preview only. No invitation will be sent.')}</small></label>`:''}
 <label class="field">${t('هويّتك التجريبية','Your sample identity')}
 <select id="identity" name="identity">${['B','A'].map(id=>`<option value="${id}" ${p.id===id?'selected':''}>${local(demoName(person(id)))} · ${person(id).age} · ${city(person(id))}</option>`).join('')}</select></label>
 <div class="metaRow">${chip(t('إماراتي'+(p.gender==='F'?'ة':''),'UAE national'),'lock-keyhole')+chip(p.gender==='F'?t('أنثى','Female'):t('ذكر','Male'))+chip(p.age+' · '+city(p))}</div>
 ${submit(t('الدخول بالهوية الرقمية','Sign in with UAE PASS'),'fingerprint')}
 </form>
 ${fold(`<p>${t('في هذا العرض، العمر والجنس والجنسية والإمارة ثابتة لكل هوية خيالية.','Age, gender, nationality and emirate are locked for each fictional identity.')}</p>`)}
 ${goBack('start',t('تغيير المسار','Change path'))}`
}
function intro(){
 return `<img class="inset" src="${art.contemporary}" alt="">
 ${heading(t('ما الذي يهمّك في الزواج؟','What matters to you in marriage?'),t('استبيان واحد قبل الخطبة وبعدها','One questionnaire for the whole journey'))}
 <div class="metaRow">${chip(t('حتى 52 سؤالًا','Up to 52 questions'),'clipboard-list')+chip(t('نحو 15 دقيقة','About 15 minutes'),'hourglass','peach')}</div>
 ${plus('begin',Object.keys(model.draft).length?t('متابعة الإجابات','Resume questions'):t('ابدأ الأسئلة','Start questions'))}
 ${btn('sample',t('جرّب بإجابات جاهزة','Try with sample answers'),'sparkles','secondary')}
 ${details(t('مَن يطّلع على إجاباتي؟','Who can see my answers?'),`<p>${privacy()} ${t('لا نطلب القبيلة أو الأصل أو المذهب أو اسم العائلة أو الدخل. لا تدخل المعلومات الصحية في حساب التقارب.','We don’t ask for tribe, origin, sect, family name or income. Health answers never affect your match score.')}</p>`)}
 ${goBack('register')}`
}
function questionView(){
 const q=qs(), choice=model.draft[q.id], vals=options(q), i=model.i, all=qlist().length
 const mult=!!q.multi_select, selected=mult?choice||[]:[], last=model.editing||i===all-1
 const choose=(label,n)=>{
   const on=mult?selected.includes(n):choice===n
   return `<button type="button" class="answerPick" data-act="pick:${n}" aria-pressed="${on}" ${on?'aria-current="true"':''}>
   <span>${escape(label)}</span>${on?icon('circle-check'):mult?'<i class="emptyCheck"></i>':chevron()}</button>`
 }
 const info=q.type==='P'?t('خاص بالمستشارة الأسرية ولا يدخل في الترشيحات.','Private to your adviser and excluded from matching.'):
 q.topic?t('يدخل في حساب التقارب في موضوع ','Used for alignment on ')+topic(q.topic):q.scoring==='filter'?t('نراجع تفضيلات الطرفين معًا.','We check both people’s preferences.'):t('يظهر مجال العمل فقط.','Only your work sector appears.')
 return `<div class="questionTop"><b>${section(q.section)}</b><bdi>${i+1} / ${all}</bdi></div>
 <progress aria-label="${t('تقدمك','Progress')}" value="${i+1}" max="${all}"></progress>
 <div class="questionCard stepForward" data-q="${q.id}">
 <h1 id="questionTitle" tabindex="-1">${ask(q)}</h1>
 <small id="questionHint">${q.type==='P'?icon('lock-keyhole',16)+' '+info:mult?t('حدّد اختياراتك ثم تابع.','Make your selections, then continue.'):t('اختر إجابة للانتقال مباشرة.','Choose an answer to continue.')}</small>
 <div class="stack answerOptions ${vals.length>5?'many':''}">${vals.map(choose).join('')}</div>
 ${q.allow_other?`<div class="customOption">
 <button class="answerPick ownAnswer" data-act="custom" aria-expanded="${!!choice?.other}" aria-controls="customEditor">${icon('pencil',17)}<span>${t('أكتب إجابتي بنفسي','Write my own answer')}</span></button>
 <form data-form="customSave" id="customEditor" ${choice?.other?'':'hidden'}>
 <label class="field"><span class="sr">${t('إجابتي','My answer')}</span><textarea dir="auto" name="custom" required rows="2" maxlength="100" placeholder="${t('مثال خيالي دون بيانات تعريفية','Use a fictional example without identifying details')}">${escape(choice?.other)}</textarea></label>
 <div class="split"><small><bdi id="count">${choice?.other?.length||0} / 100</bdi></small>
 ${submit(t('حفظ ومتابعة','Save and continue'),next(),'primary trailing')}</div></form></div>`:''}
 ${mult?plus('multi',last?t('مراجعة','Review'):t('التالي','Next'),next(),selected.length?'':'disabled'):''}
 </div>
 <div class="questionFoot">${goBack('prev',model.editing?t('إلغاء التعديل','Cancel edit'):t('السابق','Back'))}
 ${link('why',t('لماذا نسأل؟','Why we ask'),'circle-help')}</div>`
}
function priorities(){
 const high=Object.values(model.priorities).filter(x=>x==='dealbreaker').length
 return `${heading(t('رتّب أولوياتك','Set your priorities'),t('اختر ثلاثة مواضيع أساسية كحد أقصى.','Mark up to three topics as essential.'))}
 <div class="metaRow">${chip(high+' / 3 · '+local(levels.dealbreaker),'settings-2')}</div>
 <div class="priorityList">${Object.keys(subjects).map(k=>`<fieldset><legend>${topic(k)}</legend><div class="pills">${Object.keys(levels).map(v=>
 `<button data-act="level:${k}:${v}" aria-pressed="${(model.priorities[k]||'normal')===v}">${local(levels[v])}</button>`).join('')}</div></fieldset>`).join('')}</div>
 ${fold(`<p>${t('الموضوع الأساسي وزنه ثلاثة أضعاف ويستبعد ترشيحًا يقلّ فيه التقارب عن النصف. المهم ضعفا العادي والمرن نصفه.','An essential topic counts triple and rules out matches below 50% on that topic. Important counts double and flexible counts half.')}</p>`)}
 ${plus('review',t('مراجعة الإجابات','Review answers'))}${goBack('last')}`
}
function review(){
 const answers=model.draft, firstMissing=qlist().findIndex(q=>answers[q.id]==null)
 return `${heading(t('راجع إجاباتك','Review your answers'),privacy())}
 ${details(t('ماذا يظهر في نبذتي؟','What appears on my profile?'),publicDetails({...me(),answers}))}
 ${check('rep',t('أرغب في حضور ممثّل عن أسرتي','I’d like a family representative to join'),me().familyRep)}
 <div class="stack">${Object.keys(sections).map(k=>{
 const rows=qlist().filter(q=>q.section===k)
 return details(section(k)+' · '+rows.filter(q=>answers[q.id]!=null).length+'/'+rows.length,rows.map(q=>`<div class="response"><div><small>${ask(q)}</small><b>${answer(q,{answers})}</b></div>${link('edit:'+q.id,t('تعديل','Edit'),'pencil')}</div>`).join(''))
 }).join('')}</div>
 ${btn('priorities',t('مراجعة الأولويات','Review priorities'),'settings-2','secondary')}
 ${firstMissing!==-1?plus('missing',t('إكمال الأسئلة','Complete missing answers')):plus('confirm',t('تأكيد وإرسال','Confirm and submit'),'check')}
 <small>${t('يمكنك التعديل إلى أن يبدأ طلب التعرّف.','You can edit until an introduction is pending.')}</small>`
}
