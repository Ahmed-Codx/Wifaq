// One tab holds the entire rehearsal, including the simulated role switches.
const $ = s=>document.querySelector(s)
const sheet=$('#sheet')
const day=86400000
const key='wifaq-journey-2.1'
const fresh=()=>({screen:'start',id:'B',account:null,preview:'B',lang:ui.lang,db:Matching.seed(questions),offset:0,first:'',draft:{},priorities:{},i:0})
let model=fresh()
try { const saved=JSON.parse(sessionStorage.getItem(key)); if(saved?.db) model=saved } catch {}
// Keep a journey already in progress when upgrading from the earlier demo.
if(!Object.hasOwn(model,'account')){
 model.account=model.screen==='start'&&!model.returnTo?null:model.id
 model.preview=model.id
}
if(['#en','#ar'].includes(location.hash)) model.lang=location.hash.slice(1)
const now=()=>Date.now()+model.offset
const me=()=>model.db.users[model.id]
const other=()=>model.id==='B'?'A':'B'
const known=()=>model.route==='known'
const person=id=>model.db.users[id]
const current=()=>model.db.cases[me().caseId]
const visible=answers=>questions.filter(q=>q.id!=='q2'||answers.q1!==0)
const qlist=()=>visible(model.draft).map(q=>participantQuestion(q,me()?.gender))
const qs=()=>qlist()[model.i]
const storeState=()=>{try{sessionStorage.setItem(key,JSON.stringify(model))}catch{}}
const bi=(ar,en)=>({ar,en})
const subjects={
 home:bi('السكن','Housing'),work:bi('خطط العمل','Work plans'),kids:bi('الأطفال','Children'),faith:bi('الدين والقيم','Faith & values'),
 money:bi('المال','Finances'),fam:bi('دور الأسرة','Family involvement'),life:bi('نمط الحياة','Lifestyle'),pers:bi('الشخصية','Personality'),int:bi('الاهتمامات','Interests')
}
const topic=k=>local(subjects[k])
const sections={
 about_you:bi('عن نفسك','About you'),health:bi('الصحة والدعم','Health & support'),what_you_accept:bi('تفضيلات الزواج','Partner preferences'),home_location:bi('السكن والموقع','Home & location'),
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
const demoName=p=>model.intake&&p.id===model.intake.partner&&model.first?bi(model.first,model.first):model.displayName&&p.id===(model.intake?.owner||model.id)?bi(model.displayName,model.displayName):p.gender==='F'?bi('مريم','Maryam'):bi('خالد','Khalid')
const partnerName=p=>model.intake&&p.id===model.intake.owner?demoName(p):model.intake&&p.id===model.intake.partner?bi(model.first,model.first):known()?bi(model.first,model.first):p.id==='A'||p.id==='B'?demoName(p):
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
function registration(){
 return `${mark('users-round')}
 ${heading(engagementEntry()?t('تعرّفا أكثر على بعضكما','Get to know each other better'):t('من في بالك؟','Who do you have in mind?'))}
 <form data-form="register" autocomplete="off">
 <label class="field">${t('الاسم الأول للطرف الآخر','Their first name')}<input name="first" required maxlength="32" dir="auto" value="${escape(model.first)}" placeholder="${t('مثال','Example')+' · '+local(demoName(person(other())))}">
 <small>${t('اسم خيالي فقط. لن نرسل دعوة.','Use a fictional name. No invitation will be sent.')}</small></label>
 ${submit(t('متابعة','Continue'),next(),'primary trailing')}
 </form>
 ${goBack('paths',t('تغيير المسار','Change path'))}`
}
function intro(){
 return `<img class="inset" src="${art[theme()]}" alt="">
 ${heading(model.intake&&model.id===model.intake.partner?t('استبيان الطرف الآخر · تجريبي','Partner questionnaire · Demo'):t('ما الذي يهمّك في الزواج؟','What matters to you in marriage?'),t('استبيان واحد لرحلتك','One questionnaire for the whole journey'))}
 <div class="metaRow">${chip(t('حتى 52 سؤالًا','Up to 52 questions'),'clipboard-list')+chip(t('نحو 15 دقيقة','About 15 minutes'),'hourglass','peach')}</div>
 ${plus('begin',Object.keys(model.draft).length?t('متابعة الإجابات','Resume questions'):t('بدء الأسئلة','Start questions'))}
 ${btn('sample',t('تجربة إجابات جاهزة','Try with sample answers'),'sparkles','secondary')}
 ${details(t('مَن يطّلع على إجاباتي؟','Who can see my answers?'),`<p>${privacy()} ${t('لا نطلب القبيلة أو الأصل أو المذهب أو اسم العائلة أو الدخل. لا تدخل المعلومات الصحية في حساب التقارب.','We don’t ask for tribe, origin, sect, family name or income. Health answers never affect your match score.')}</p>`)}
 ${model.intake&&model.id===model.intake.partner?'':goBack(known()||engagementEntry()?'register':'paths')}`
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
 <small id="questionHint">${q.type==='P'?icon('lock-keyhole',16)+' '+info:mult?t('يمكن اختيار أكثر من إجابة قبل المتابعة.','Make your selections, then continue.'):t('تظهر الخطوة التالية فور اختيار إجابة.','Choose an answer to continue.')}</small>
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
function priorityHelp(key){
 const title=t('معاني المستويات','What the levels mean')
 if(key==='levels'){
  const rules={
   dealbreaker:t('ثلاثة أضعاف الوزن. يُستبعد الترشيح إذا قلّ التقارب في هذا الموضوع عن 50٪. يمكن اختيار ثلاثة مواضيع أساسية كحد أقصى.','Triple weight. A match needs at least 50% alignment on this topic. Choose up to three essential topics.'),
   important:t('يتضاعف وزن الموضوع.','Counts twice as much as normal.'),
   normal:t('يحتفظ الموضوع بوزنه الأصلي.','Uses the topic’s usual weight.'),
   flexible:t('يُحتسب نصف وزن الموضوع.','Counts half as much as normal.')
  }
  return popup(title,Object.keys(levels).map(v=>`<div><b>${local(levels[v])}</b><p>${rules[v]}</p></div>`).join(''))
 }
 const meanings={
  home:t('شكل بيتكما الأول، ومدى قربه من الأهل، وحاجتكما إلى مساعدة منزلية.','Your first home, how close you live to family and whether you want household help.'),
  work:t('خطط العمل قبل الإنجاب وبعده، مثل الاستمرار بدوام كامل أو اختيار دوام مرن.','Work plans before and after children, such as keeping full-time hours or switching to flexible work.'),
  kids:t('عدد الأطفال الذي تتمنّيانه، وتوقيت الإنجاب، ومن يرعاهم أثناء العمل.','How many children you hope for, when to start a family and who looks after them during work.'),
  faith:t('كيف تعيشان قيمكما الدينية يوميًا، مثل تنظيم وقت الصلاة والتعامل مع اختلاف الآراء.','How you practise your faith together, from planning around prayer times to respecting different views.'),
  money:t('كيف تديران ميزانية البيت، وما تفضّلان إنفاقه أو ادّخاره، حتى عند التخطيط للزفاف.','How you manage the household budget, save and spend, including plans for the wedding.'),
  fam:t('دور الأهل في قراراتكما، وعدد الزيارات، وما تفضّلان أن يبقى بينكما.','How often you see family, when to ask parents for advice and what stays between you.'),
  life:t('كيف تقضيان وقتكما، مثل السفر والزيارات والوقت الذي يحتاجه كل منكما لنفسه.','Your daily routines, from travel and social plans to how much time you each like alone.'),
  pers:t('كيف يعبّر كل منكما عن اهتمامه ويتعامل مع الخلاف، مثل النقاش فورًا أو بعد استراحة.','How you show care and handle disagreements, such as talking right away or taking a break first.'),
  int:t('الهوايات التي تستمتعان بها معًا، مثل القراءة أو الرياضة أو التخييم.','Hobbies you might enjoy together, such as reading, sports or camping.')
 }
 if(Object.hasOwn(meanings,key))popup(topic(key),`<p>${meanings[key]}</p>`)
}
function priorities(){
 const high=Object.values(model.priorities).filter(x=>x==='dealbreaker').length
 const help=k=>{
  const label=t('توضيح أولوية ','About ')+topic(k)
  return `<button type="button" class="mini" data-act="helpPriority:${k}" aria-haspopup="dialog" aria-controls="sheet" aria-label="${label}" title="${label}">${icon('circle-help',19)}</button>`
 }
 return `${heading(t('ترتيب الأولويات','Set your priorities'))}
 <div class="split priorityTools">
 <span role="status">${chip(local(levels.dealbreaker)+' · <bdi>'+high+' / 3</bdi>')}</span>
 ${btn('helpPriority:levels',t('معاني المستويات','What the levels mean'),'circle-help','link','aria-haspopup="dialog" aria-controls="sheet"')}</div>
 <div class="priorityList">${Object.keys(subjects).map(k=>`<fieldset aria-labelledby="priority-${k}"><legend><span id="priority-${k}">${topic(k)}</span>${help(k)}</legend><div class="pills">${Object.keys(levels).map(v=>
 `<button type="button" data-act="level:${k}:${v}" aria-pressed="${(model.priorities[k]||'normal')===v}">${local(levels[v])}</button>`).join('')}</div></fieldset>`).join('')}</div>
 ${plus('review',t('مراجعة الإجابات','Review answers'))}${goBack('last')}`
}
function review(){
 const answers=model.draft, items=qlist(), total=items.filter(q=>answers[q.id]!=null).length
 return `<div class="split">${heading(t('مراجعة إجاباتك','Review answers'))}
 ${chip(`<bdi>${total} / ${items.length}</bdi>`,total===items.length?'circle-check':'clipboard-list',total===items.length?'sage':'peach')}</div>
 ${details(t('ما يراه الطرف الآخر','What they see'),publicDetails({...me(),answers}))}
 <div class="reviewSections">${Object.keys(sections).map(k=>{
 const rows=items.filter(q=>q.section===k)
 const count=rows.filter(q=>answers[q.id]!=null).length
 const title=`<span>${section(k)}</span>${count<rows.length?`<bdi>${count}/${rows.length}</bdi>`:''}`
 return details(title,rows.map(q=>`<div class="response"><div><small>${ask(q)}</small><b>${answer(q,{answers})}</b></div>${link('edit:'+q.id,t('تعديل','Edit'),'pencil')}</div>`).join(''))
 }).join('')}</div>
 ${link('priorities',t('تعديل الأولويات','Edit priorities'),'settings-2')}
 ${check('rep',t('سأختار ممثّلًا عن أسرتي','I’ll nominate a family representative'),me().familyRep)}
 <small class="reviewPrivacy">${icon('lock-keyhole',16)}${t('الاستبيان الكامل لك وللمستشارة الأسرية فقط.','Only you and your adviser see the full questionnaire.')}</small>
 ${total<items.length?plus('missing',t('إكمال الأسئلة','Finish questions')):plus('confirm',t('تأكيد وإرسال','Confirm and submit'),'check')}`
}
