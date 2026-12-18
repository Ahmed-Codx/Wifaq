// Only render inside an assigned, active demonstration case. No network or microphone access.
globalThis.Advisor = (() => {
  const side = id => id==='a'?t('الطرف الأول','First participant'):t('الطرف الثاني','Second participant')
  const joint = c => c.engagement?c.engagement.sessions.filter(s=>s.status==='completed').at(-1):c.sessions?.find(s => s.id==='joint' && s.completedAt!=null)
  const row = (title,text) => `<div><b>${title}</b><p>${text}</p></div>`
  const fold = (title,content,open=false) => `<details${open?' open':''}><summary>${title}</summary><div class="stack">${content}</div></details>`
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
    return fold(t('مقارنة الإجابات','Compare answers'),
      note(t('الإجابات سرّية. لا تؤثّر الصحة في النسبة.','Confidential. Health answers never affect alignment.'),'lock-keyhole','sage') +
      fold(t('للمراجعة','Review flags')+' · '+review.length,review.join('') || t('لا تنبيهات','No flags')) +
      [...bySection].map(([k,rows]) => fold(section(k),rows.join(''))).join(''))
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

  function review(c,env) {
    const session=joint(c)
    const home=env.questions.find(q => q.id==='q13')
    const source=session?t('ملاحظات الجلسة','Session notes'):t('ملاحظات الاستبيان','Questionnaire notes')
    const choices=session && home? t(home.optionsAr,home.options):[]
    const housing=choices.length?fold(t('مقارنة خطّة السكن','Check housing plans'),
      ['a','b'].map(id=>`<label class="field">${side(id)}
        <select name="home-${id}"><option value="">${t('لم يُذكر','Not discussed')}</option>
        ${choices.map((label,i)=>option(i,escape(label),session.home?.[id])).join('')}</select>
        <small>${t('الاستبيان','Questionnaire')} · ${env.answer(home,env[id])}</small></label>`).join('')):''
    const notes=`<label class="field">${source}
      <textarea dir="auto" autocomplete="off" maxlength="700" rows="3" name="note-joint"
        placeholder="${t('ملاحظات خيالية دون أسماء','Fictional details only. Omit names.')}">${escape(session?session.notes:c.reviewNotes)}</textarea></label>`
    const ready=c.summarySource===(session?'joint':'questionnaire')
    return `<form data-form="adv-summary">
      ${fold(t('ملاحظات خاصة','Private notes'),notes+housing)}
      ${submit(ready?t('حفظ وتحديث الملخّص','Save and refresh summary'):t('حفظ وإنشاء ملخّص تجريبي','Save and generate sample summary'),'sparkles','secondary')}
    </form>${ready?brief(c,env):''}`
  }

  function brief(c,env) {
    const {match}=env
    const session=joint(c)
    const conflicts=match.mismatches.filter(key => Object.hasOwn(match.topics,key))
    const notes=session?session.notes:c.reviewNotes
    const verify=['a','b'].filter(id=>session?.home?.[id]!=null && session.home[id]!==env[id].answers.q13)
    return `<div class="stack" role="status">
      ${chip(t('ملخّص توضيحي بالذكاء الاصطناعي','Sample AI summary'),'sparkles','peach')}
      <small>${session?t('من الاستبيان والملاحظات فقط','From answers and notes only'):t('من الاستبيان فقط','From the questionnaire only')}</small>
      <article class="plan">
        ${row(t('نقاط الاتفاق','In common'),labels(match.agreements,env))}
        ${row(t('للنقاش','To discuss'),labels(match.discuss,env))}
        ${conflicts.length?row(t('أولويات متعارضة','Conflicting priorities'),labels(conflicts,env)):''}
        ${verify.length?row(t('تحتاج خطّة السكن إلى توضيح','Clarify housing plans with'),verify.map(side).join(t('، ', ', '))):''}
      </article>
      ${notes?fold(t('ملاحظاتك','Your notes'),`<bdi dir="auto">${escape(notes)}</bdi>`):''}
      ${fold(t('أسئلة مقترحة','Suggested questions'),match.discuss.map(k=>`<p>${agenda(k)}</p>`).join(''))}
    </div>`
  }

  function picker(c,env) {
    const prior=c.recommendations[1]
    if (prior) return fold(t('التوصية المسجّلة','Saved recommendation'),row(recommendations()[prior.value],labels(prior.topics,env)))
    if (c.stage!=='decision') return ''
    const choices=Object.keys(env.match.topics)
    const topicSelect=i => `<label class="field">${i?t('موضوع إضافي','Additional topic'):t('الموضوع','Topic')}
      <select name="topic${i}">${i?`<option value="">${t('لا يوجد','None')}</option>`:''}
      ${choices.map(key => option(key,env.topic(key),env.match.discuss[i])).join('')}</select></label>`
    return `<form class="record" data-form="adv-recommend">
      <label class="field">${t('توصيتك · اختياري','Recommendation · Optional')}
        <select name="value" required><option value="">${t('اختيار التوصية','Choose advice')}</option>
        ${recommendations().map((label,i) => option(i,label)).join('')}</select></label>
      ${fold(t('المواضيع المشتركة','Topics to share'),topicSelect(0)+topicSelect(1))}
      <small>${t('يرى الطرفان التوصية وعناوين المواضيع فقط.','Only advice and topic names are shared.')}</small>
      ${submit(t('حفظ التوصية','Save recommendation'),'check')}
    </form>`
  }

  function render(c,env) {
    const {match,bars}=env
    const details=fold(t('التقارب حسب الموضوع','Alignment by topic'),bars(match))+comparison(env)+review(c,env)+picker(c,env)
    return `${chip(t('للمستشارة الأسرية فقط','Private adviser view'),'lock-keyhole','sage')}
      <h1>${t('الحالة','Case')} <bdi>${escape(c.id)}</bdi></h1>
      <div class="highlight">
        <div class="split"><strong>${t('تقارب التفضيلات','Preference alignment')}</strong><bdi>${match.mutual.toFixed(1)}%</bdi></div>
        <small>${t('للنقاش','Discuss')} · ${labels(match.discuss,env)}</small>
      </div>
      ${c.stage==='record'?btn('record',t('تسجيل الخِطبة','Record engagement'),'calendar-check')+fold(t('مراجعة الحالة','Case review'),details,c.showReview):details}`
  }

  function handle(c,env,action,data) {
    if ((!c.engagement&&c.khutbaAt!=null) || c.stage==='closed') return null
    if (action==='adv-summary') {
      const session=joint(c)
      const notes=String(data['note-joint'] || '').trim().slice(0,700)
      if (session) {
        session.notes=notes
        session.home={}
        const home=env.questions.find(q=>q.id==='q13')
        for(const id of ['a','b']){
          const value=data['home-'+id]
          if(home?.options.some((_,i)=>String(i)===value))session.home[id]=Number(value)
        }
      } else c.reviewNotes=notes
      c.summarySource=session?'joint':'questionnaire'
      if (c.stage==='record') c.showReview=true
    }
    if (action==='adv-recommend' && c.stage==='decision' && !c.recommendations[1] && ['0','1','2'].includes(data.value)) {
      const topics=[...new Set([data.topic0,data.topic1].filter(k => Object.hasOwn(env.match.topics,k)))]
      c.recommendations[1]={value:Number(data.value),topics:topics.length?topics:[...env.match.discuss]}
      return 'tracker'
    }
    return null
  }
  return {render,handle}
})()
