// Only render inside an assigned, active demonstration case. No network or microphone access.
globalThis.Advisor = (() => {
  const side = id => ({
    a:t('الطرف الأول','First participant'), b:t('الطرف الثاني','Second participant'),
    joint:t('اللقاء المشترك','Joint conversation')
  })[id]
  const round = c => c.stage==='decision1' ? 1 : c.stage==='decision2' ? 2 : 0
  const sessions = c => c.sessions.filter(s => ['a','b','joint'].includes(s.id) && s.completedAt != null)
  const row = (title,text) => `<div><b>${title}</b><p>${text}</p></div>`
  const fold = (title,content) => `<details><summary>${title}</summary><div class="stack">${content}</div></details>`
  const labels = (keys,env) => keys.length ? keys.map(env.topic).join(t('، ', ', ')) : t('لا يوجد','None')
  const option = (value,text,current) => `<option value="${value}" ${String(current)===String(value)?'selected':''}>${text}</option>`
  const recommendations = () => [t('المتابعة','Proceed'),t('المتابعة بعد مناقشة بعض النقاط','Proceed with points to resolve'),t('لا أنصح بالمتابعة','Not recommended')]

  function comparison(env) {
    const {a,b,questions,section,ask,answer,match}=env
    const bySection = new Map()
    const review = []
    for (const q of questions) {
      const sides = [a,b].filter(p => p.answers[q.id]!=null)
      if (!sides.length) continue
      const custom = sides.some(p => p.answers[q.id]?.other!=null)
      const status = [
        custom ? t('إجابة مكتوبة','Written response') : '',
        match.mismatches.includes(q.id) ? t('اختلاف في الشروط','Different requirements')
          : q.id==='q11' && match.flags.includes(q.id) ? t('مراجعة مدة الغياب للعمل','Check work rotations') : ''
      ].filter(Boolean).join(' · ')
      const pair = [a,b].map((p,i) => `<div><strong>${side(i?'b':'a')}</strong><p>${sides.includes(p)?answer(q,p):t('لا ينطبق','Not applicable')}</p></div>`).join('')
      const entry = `<div class="compareRow"><b>${ask(q)}</b>${status?chip(status,'pencil','peach'):''}<div class="comparePair">${pair}</div></div>`
      if (!bySection.has(q.section)) bySection.set(q.section,[])
      bySection.get(q.section).push(entry)
      if (status) review.push(entry)
    }
    return fold(t('الإجابات الخاصة والتنبيهات','Private answers and flags'),
      note(t('لا تُنقل الإجابات إلى الطرف الآخر أو الأسرة. لا تدخل الإجابات الصحية في حساب التوافق.','Keep answers private from the other participant and both families. Health answers do not affect the score.'),'lock-keyhole','sage') +
      fold(t('للمراجعة','Review flags')+' · '+review.length,review.join('') || t('لا تنبيهات','No flags')) +
      [...bySection].map(([k,rows]) => fold(section(k),rows.join(''))).join(''))
  }

  function checklist(env) {
    return [
      t('سبب الزواج الآن والوقت المتوقع للمَلْكة والزفاف','Why now, and when to plan the marriage contract and wedding'),
      t('الأولويات الثابتة ومجالات المرونة','Non-negotiables and possible compromises'),
      labels(env.match.discuss,env),
      t('خطة السكن دون مبالغ الدخل','Housing plans without income figures'),
      t('دور كل أسرة بعد الزواج','Each family’s role after marriage'),
      t('العمل والإنجاب ورعاية الأطفال','Work, children and childcare'),
      t('أيّ زواج أو خِطبة سابقة','Previous marriage or engagement'),
      t('توقعات ممثل الأسرة','The family representative’s expectations'),
      t('أسئلة للطرف الآخر','Questions to raise with the other participant')
    ]
  }

  function homeOptions(env) {
    const home=env.questions.find(q => q.id==='q13')
    return t(home.optionsAr,home.options)
  }

  function sessionForm(s,env) {
    const id=s.id
    const individual=id!=='joint'
    const checked=s.checked || []
    const checklistUI=individual?fold(t('محاور اللقاء','Checklist')+` · <bdi>${checked.length}/9</bdi>`,
      checklist(env).map((item,i) => check('check-'+id+'-'+i,item,checked.includes(i))).join('')):''
    // An optional structured note makes consistency checks deterministic in the offline demo.
    const housing=individual?`<label class="field">${t('السكن الأول كما ورد في اللقاء','First home mentioned in the session')}
      <select name="home-${id}"><option value="">${t('لم يُذكر','Not discussed')}</option>
      ${homeOptions(env).map((item,i) => option(i,escape(item),s.home)).join('')}</select></label>`:''
    return fold(side(id),checklistUI+housing+`<label class="field">${t('ملاحظات خاصة','Private notes')}
      <textarea dir="auto" autocapitalize="sentences" autocomplete="off" maxlength="700" rows="3" name="note-${id}"
      placeholder="${t('مثال خيالي فقط، دون أسماء أو بيانات تواصل','Fictional examples only. Omit names and contact details.')}">${escape(s.notes)}</textarea></label>`)
  }

  function agenda(key) {
    return ({
      home:t('كيف نختار مسكنًا يجمع بين الخصوصية والقرب من الأهل؟','How could your first home balance privacy and visits to family?'),
      work:t('كيف سيتغيّر أسبوع العمل إذا احتاج طفل إلى رعاية؟','How would the working week change if a child needed care?'),
      kids:t('كيف تتقاسمان رعاية طفل في يوم عمل مزدحم؟','How would you share childcare on a busy workday?'),
      faith:t('ما العبادة التي تودّان تخصيص وقت لها معًا؟','Which acts of worship would you make time for together?'),
      money:t('ما المشتريات التي تتطلب اتفاقكما مسبقًا؟','Which purchases would you agree on in advance?'),
      fam:t('متى تطلبان مشورة الأهل، وما الذي يبقى بينكما؟','When would you ask family for advice, and what would stay private?'),
      life:t('كيف توزّعان عطلة نهاية الأسبوع بين الراحة والزيارات؟','How would you balance rest and visits on a weekend?'),
      pers:t('بعد خلاف، كيف تتفقان على موعد للعودة إلى الحوار؟','After a disagreement, how would you set a time to talk again?')
    })[key]
  }

  function summary(s,env) {
    const home=env.questions.find(q => q.id==='q13')
    const earlier=s.id==='joint'?null:env[s.id].answers.q13
    const sample=s.id==='joint'
      ? t('ناقش الطرفان كيف يجرّبان ترتيبًا مشتركًا ويراجعانه بعد شهر.','Both sides explored trying an arrangement and reviewing it after a month.')
      : s.id==='a'
      ? t('طلب الطرف الأول توضيح المسؤوليات اليومية قبل الاتفاق على موعد الزواج.','The first participant wanted to clarify daily responsibilities before agreeing a wedding date.')
      : t('أراد الطرف الثاني الاتفاق على حدود مشاركة الأهل في القرارات.','The second participant wanted to agree on boundaries for family involvement in decisions.')
    const text=s.notes ? `<bdi dir="auto">${escape(s.notes)}</bdi>` : sample
    let checkText=''
    if (s.home!=null && earlier!=null) {
      const same=earlier===s.home
      const tag=same?t('يتوافق مع الإجابة السابقة','Matches the earlier answer'):t('للاستيضاح على انفراد','Clarify privately')
      checkText=note(`<b>${tag}</b><br>${t('السكن في الاستبيان','Home in questionnaire')} · ${env.answer(home,env[s.id])}<br>${t('السكن في اللقاء','Home in session')} · ${escape(homeOptions(env)[s.home])}`,'clipboard-check',same?'sage':'peach')
    } else if (s.id!=='joint') {
      checkText=`<small>${t('حدّد إجابة السكن في ملاحظات اللقاء لمقارنتها بالاستبيان.','Choose a home preference in the session notes to compare it with the questionnaire.')}</small>`
    }
    return `<article class="plan">${row(side(s.id),text)}${checkText}</article>`
  }

  function brief(c,env) {
    const {match}=env
    const conflicts=match.mismatches.filter(key => key in match.topics)
    return `<div class="stack" role="status">
      ${chip(t('نموذج توضيحي لملخّص الذكاء الاصطناعي','Sample AI summary'),'sparkles','peach')}
      <small>${t('يعرض الملاحظات المكتوبة أو أمثلة خيالية. لا يوجد تسجيل أو تحليل للصوت.','Shows entered notes or fictional examples. No audio is recorded or analysed.')}</small>
      ${sessions(c).map(s => summary(s,env)).join('')}
      ${row(t('نقاط الاتفاق','Shared priorities'),labels(match.agreements,env))}
      ${row(t('نقاط للنقاش','Differences to explore'),labels(match.discuss,env))}
      ${row(t('تعارضات في الأولويات الثابتة','Conflicting non-negotiables'),labels(conflicts,env))}
      ${row(t('مقترح للّقاء المشترك','Suggested joint agenda'),match.discuss.map(key => agenda(key)).join('<br>'))}
    </div>`
  }

  function picker(c,env,n) {
    const prior=c.recommendations[n]
    if (prior) return row(t('التوصية المسجّلة','Recorded recommendation'),recommendations()[prior.value]+' · '+labels(prior.topics,env))
    const choices=Object.keys(env.match.topics)
    const topicSelect=i => `<label class="field">${i?t('موضوع إضافي','Additional topic'):t('موضوع التوصية','Reason for recommendation')}
      <select name="topic${i}">${i?`<option value="">${t('دون موضوع إضافي','None')}</option>`:''}
      ${choices.map(key => option(key,env.topic(key),env.match.discuss[i])).join('')}</select></label>`
    return `<form class="record" data-form="adv-recommend">
      <label class="field">${t('توصيتك للجولة','Your recommendation for round')} ${n}
        <select name="value" required><option value="">${t('اختيار التوصية','Choose a recommendation')}</option>
        ${recommendations().map((label,i) => option(i,label)).join('')}</select></label>
      ${fold(t('الموضوعات المرفقة','Topics to share')+' · '+labels(env.match.discuss,env),topicSelect(0)+topicSelect(1))}
      <small>${t('يرى الطرفان التوصية وعناوين الموضوعات فقط، والقرار لهما.','Both people see only your advice and topic names. The decision is theirs.')}</small>
      ${submit(t('تأكيد التوصية','Confirm recommendation'),'check')}
    </form>`
  }

  function render(c,env) {
    const {match,bars}=env
    const completed=sessions(c)
    const n=round(c)
    const output=c.summaryCount && c.summaryCount===completed.length
    return `${chip(t('للمستشارة الأسرية فقط','Private advisor view'),'lock-keyhole','sage')}
      <h1>${t('ملف الحالة','Case file')} <bdi>${escape(c.id)}</bdi></h1>
      <div class="highlight">
        <div class="split"><strong>${t('توافق التفضيلات','Preference alignment')}</strong><bdi>${match.mutual.toFixed(1)}%</bdi></div>
        <small>${t('للنقاش','Discuss')} · ${labels(match.discuss,env)}</small>
      </div>
      ${fold(t('التوافق حسب الموضوع','Alignment by topic'),bars(match))}
      ${comparison(env)}
      ${completed.length?`<form data-form="adv-summary">
        <fieldset class="stack"><legend>${t('ملاحظات اللقاءات','Session notes')}</legend>
          ${completed.map(s => sessionForm(s,env)).join('')}
        </fieldset>
        ${submit(output?t('حفظ وتحديث الملخّص','Save and refresh summary'):t('حفظ وإنشاء ملخّص تجريبي بالذكاء الاصطناعي','Save and generate AI summary'),'sparkles','secondary')}
      </form>`:fold(t('محاور الجولة الأولى','Round one checklist'),checklist(env).map((item,i) => `<p>${i+1} · ${item}</p>`).join(''))}
      ${output?brief(c,env):''}
      ${n?picker(c,env,n):''}
      ${c.stage==='record'?btn('record',t('تسجيل الخِطبة','Record khutba'),'calendar-check'):''}`
  }

  function handle(c,env,action,data) {
    if (c.khutbaAt!=null || c.stage==='closed') return null
    if (action==='adv-summary') {
      const completed=sessions(c)
      for (const s of completed) {
        s.notes=String(data['note-'+s.id] || '').trim().slice(0,700)
        if (s.id==='joint') continue
        s.checked=checklist(env).map((_,i) => i).filter(i => data['check-'+s.id+'-'+i])
        const home=data['home-'+s.id]
        s.home=homeOptions(env).some((_,i) => String(i)===home)?Number(home):null
      }
      c.summaryCount=completed.length
    }
    const n=round(c)
    if (action==='adv-recommend' && n && !c.recommendations[n] && ['0','1','2'].includes(data.value)) {
      const topics=[...new Set([data.topic0,data.topic1].filter(k => Object.hasOwn(env.match.topics,k)))]
      c.recommendations[n]={value:Number(data.value),topics:topics.length?topics:[...env.match.discuss]}
      return 'tracker'
    }
    return null
  }
  return {render,handle}
})()
