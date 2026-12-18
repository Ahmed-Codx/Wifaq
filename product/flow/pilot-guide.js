// Prototype similarity rules. A score describes these questionnaire choices,
// without estimating the importance of a topic or a marriage outcome.
const chemistryOpenChoices={q13:3,q14:3,q15:3,q16:3,q17:3,q18:2,q20:3,q21:3,q22:3,q28:2,q48:3}
function chemistryItemScore(q,left,right){
 if(!q||!['C','D'].includes(q.type)||q.scoring==='private'||q.section==='health'||q.id==='q36')return null
 const a=left?.value,b=right?.value,open=chemistryOpenChoices[q.id]??q.open_option_index
 if([a,b].some(v=>!Number.isInteger(v)||v<0||v>=q.options.length||v===open))return null
 if(a===b)return 100
 // These choices overlap or describe different dimensions, so distance is unknown.
 if(q.id==='q13'&&Math.min(a,b)===0&&Math.max(a,b)===1)return null
 if(['q31','q35'].includes(q.id)||q.id==='q46'&&[a,b].includes(4))return null
 if(q.scoring==='matrix'){
  const similarity=q.matrix?.[Math.min(a,b)+'-'+Math.max(a,b)]
  return Number.isFinite(similarity)&&similarity>=0&&similarity<=1?100*similarity:null
 }
 if(q.scoring==='ordinal'){
  const indices=q.options.map((_,i)=>i).filter(i=>i!==open&&(q.id!=='q46'||i!==4))
  const span=indices.length-1
  return span>0?100*(1-Math.abs(indices.indexOf(a)-indices.indexOf(b))/span):null
 }
 return null
}
// Only the adviser has both sets of submitted answers. Rows contain catalogue
// text and a comparison label, never a name, answer or quotation from the pair.
function adviserGuide(catalog, members, lang) {
  if (members?.length !== 2 || !members.every(m => m?.submitted && m.answers)) return []
  const sections = {
    about_you: ['Background', 'نبذة شخصية'],
    what_you_accept: ['Partner preferences', 'تفضيلات الشريك'],
    health: ['Health', 'الصحة'],
    home_location: ['Home', 'السكن'],
    work_money: ['Work and money', 'العمل والمال'],
    children: ['Children', 'الأبناء'],
    family: ['Family', 'الأهل'],
    faith_values: ['Faith and values', 'الدين والقيم'],
    lifestyle: ['Daily life', 'الحياة اليومية'],
    personality_interests: ['Communication and interests', 'التواصل والاهتمامات']
  }
  // Titles can become shared topics. Questions can be asked without revealing
  // either person's choices or suggesting the couple must have a conflict.
  const topics = {
    q13: ['First home', 'البيت الأول',
      'What would give you both privacy while keeping family within reach?',
      'كيف تتصوّران بيتًا يحفظ خصوصيتكما ويُسهّل التواصل مع الأهل؟'],
    q14: ['Help at home', 'المساعدة في المنزل',
      'On a busy week, which tasks would you share and where would help be useful?',
      'في أسبوع مزدحم، كيف تتقاسمان أعمال المنزل وأين قد تحتاجان إلى مساعدة؟'],
    q15: ['Work before children', 'العمل قبل الإنجاب',
      'How would each of you make room for the other’s work plans in your first year?',
      'كيف يدعم كلّ منكما خطط الآخر المهنية في السنة الأولى؟'],
    q16: ['Work after a first child', 'العمل بعد الطفل الأول',
      'If you have a child, how would you revisit work schedules and care at home?',
      'إذا رُزقتما بطفل، كيف ستراجعان مواعيد العمل وتقسيم الرعاية في البيت؟'],
    q17: ['Income and shared expenses', 'الدخل والمصاريف المشتركة',
      'If both of you earn a salary, how would you agree on contributions to household costs?',
      'إذا كان لكلّ منكما راتب، كيف تتفقان على المساهمة في مصاريف البيت؟'],
    q18: ['Household budget', 'ميزانية البيت',
      'Who would track bills, and how would you review the budget together?',
      'من يتابع الفواتير وكيف تراجعان الميزانية معًا؟'],
    q19: ['Spending and saving', 'الإنفاق والادّخار',
      'If you had AED 1,000 left this month, how would you decide what to spend or save?',
      'لو بقي ألف درهم هذا الشهر، كيف تقرّران ما تُنفقانه وما تدّخرانه؟'],
    q20: ['Wedding plans', 'ترتيبات الزفاف',
      'How would you set a guest list that fits your budget and both families’ hopes?',
      'كيف تضعان قائمة ضيوف تراعي ميزانيتكما وتطلّعات العائلتين؟'],
    q21: ['Family size', 'حجم الأسرة',
      'What matters to each of you when you picture your family in ten years?',
      'حين تتخيّلان أسرتكما بعد عشر سنوات، ما الذي يهمّ كلًّا منكما؟'],
    q22: ['Timing of parenthood', 'توقيت الإنجاب',
      'If you hope to have children, what would help each of you feel ready?',
      'إن كنتما ترغبان في الإنجاب، ما الذي يساعد كلًّا منكما على الشعور بالاستعداد؟'],
    q23: ['Childcare', 'رعاية الأطفال',
      'If work hours overlap, what childcare plan could you rely on? What is your backup?',
      'إذا تزامنت ساعات عملكما، كيف ترتّبان رعاية الأطفال؟ وما البديل عند الحاجة؟'],
    q24: ['Advice from parents', 'مشورة الوالدين',
      'If you were choosing a home, when would you ask your parents for advice?',
      'لو كنتما تختاران بيتًا، في أي مرحلة تستشيران والديكما؟'],
    q25: ['Family visits', 'زيارات الأهل',
      'What would a month with time for both families and for yourselves look like?',
      'كيف توزّعان وقتكما خلال شهر بين زيارة العائلتين ووقت خاص بكما؟'],
    q26: ['Supporting parents', 'مساندة الوالدين',
      'If a parent needed daily help, what would you consider before changing living arrangements?',
      'إذا احتاج أحد الوالدين إلى رعاية يومية، ما الذي تدرسانه قبل تغيير ترتيبات السكن؟'],
    q42: ['Welcoming visitors', 'استقبال الزوّار',
      'How would you arrange a family visit on a day when one of you needs rest?',
      'كيف ترتّبان زيارة للأهل في يوم يحتاج فيه أحدكما إلى الراحة؟'],
    q43: ['Privacy when seeking advice', 'الخصوصية عند طلب المشورة',
      'Before asking a parent for advice, how would you decide what you can share?',
      'قبل استشارة أحد الوالدين، كيف تتفقان على ما يمكن مشاركته؟'],
    q27: ['Daily worship', 'العبادة اليومية',
      'What kind of support for worship would each of you welcome in daily life?',
      'ما نوع المساندة التي يرغب فيها كلّ منكما في عباداته اليومية؟'],
    q28: ['Personal choices about dress', 'الاختيارات الشخصية في اللباس',
      'How would you talk about clothing preferences while respecting personal choice?',
      'كيف تناقشان تفضيلات اللباس مع احترام الاختيار الشخصي؟'],
    q29: ['Entertainment at home', 'الترفيه في المنزل',
      'What would you both enjoy watching or listening to at home?',
      'ما الذي تستمتعان بمشاهدته أو الاستماع إليه معًا في البيت؟'],
    q30: ['Social gatherings', 'المناسبات الاجتماعية',
      'If one of you feels uncomfortable at a gathering, how would you handle the invitation?',
      'كيف تتعاملان مع دعوة إلى مناسبة لا يرتاح أحدكما لحضورها؟'],
    q45: ['Prayer on a day out', 'الصلاة خارج المنزل',
      'How would you make time for prayer during a full day away from home?',
      'كيف ترتّبان وقت الصلاة إذا قضيتما يومًا كاملًا خارج المنزل؟'],
    q46: ['Reading the Qur’an', 'قراءة القرآن',
      'What place would reading the Qur’an together or individually have in your week?',
      'كيف تتصوّران وقت قراءة القرآن خلال الأسبوع، معًا أو على انفراد؟'],
    q47: ['Different religious opinions', 'تعدّد الآراء الفقهية',
      'If you follow different opinions, how would you decide which household matters need a shared approach?',
      'إن اختلف رأيكما الفقهي، كيف تحدّدان ما يحتاج من أمور البيت إلى اتفاق مشترك؟'],
    q48: ['Ramadan evenings', 'ليالي رمضان',
      'How would you balance worship and invitations in the first week of Ramadan?',
      'كيف توازنان بين العبادة والدعوات في الأسبوع الأول من رمضان؟'],
    q31: ['Travel plans', 'خطط السفر',
      'How would you choose a trip that works for your budget and time off?',
      'كيف تختاران رحلة تناسب ميزانيتكما وأيام إجازتكما؟'],
    q32: ['Weekends together', 'عطلة نهاية الأسبوع',
      'If next weekend were free, what would each of you like to plan?',
      'لو كانت عطلة نهاية الأسبوع المقبلة خالية من الالتزامات، ماذا يقترح كلّ منكما؟'],
    q33: ['Social time and rest', 'اللقاءات والراحة',
      'If you received three invitations in one week, how would you choose which to accept?',
      'لو وصلتكما ثلاث دعوات في أسبوع واحد، كيف تختاران ما تلبّيانه منها؟'],
    q49: ['Time to unwind', 'وقت للراحة',
      'After a long day, how would you ask for company or quiet time?',
      'بعد يوم طويل، كيف يعبّر كلّ منكما عن رغبته في الرفقة أو بعض الهدوء بمفرده؟'],
    q50: ['Sharing family photos', 'مشاركة الصور العائلية',
      'Before sharing a family photo, how would you agree on who may see it?',
      'قبل مشاركة صورة عائلية، كيف تتفقان على من يمكنه رؤيتها؟'],
    q34: ['Handling disagreements', 'التعامل مع الخلاف',
      'When a conversation gets tense, what could either of you say to keep it respectful?',
      'حين يحتدّ النقاش، ما العبارة التي قد تساعدكما على مواصلة الحوار باحترام؟'],
    q35: ['Showing care', 'التعبير عن الاهتمام',
      'What small gesture would make each of you feel cared for after a difficult day?',
      'ما التصرّف البسيط الذي يُشعر كلًّا منكما بالاهتمام بعد يوم صعب؟'],
    q51: ['Returning to a conversation', 'العودة إلى الحوار',
      'If you pause a difficult conversation, how would you agree on a time to come back to it?',
      'إذا توقّفتما أثناء نقاش صعب، كيف تتفقان على موعد للعودة إليه؟'],
    q52: ['Seeking support', 'طلب المساندة',
      'If a disagreement keeps returning, what would tell you it is time to ask for help?',
      'إذا تكرّر الخلاف، ما العلامة التي تدلّكما على أن الوقت مناسب لطلب المساعدة؟'],
    q36: ['Hobbies and interests', 'الهوايات والاهتمامات',
      'What activity would you like to try together, and what would you keep as your own?',
      'ما النشاط الذي تودّان تجربته معًا، وما الهواية التي يفضّل كلّ منكما ممارستها بمفرده؟']
  }
  // Some options describe who chooses, or leave a plan open. Comparing them
  // literally with a concrete plan would imply a position that was never given.
  const privateRequest = a => a?.value === 'private' || (a?.value === 'custom' && [
    'I prefer to discuss this privately with the adviser.',
    'أفضل مناقشة هذا على انفراد مع المستشار.'
  ].includes(a.custom?.trim()))
  function classify(q) {
    const pair = members.map(m => m.answers[q.id])
    if (q.type === 'P' || q.scoring === 'private' || q.section === 'health' || pair.some(privateRequest)) return 'private'
    if (!['C', 'D'].includes(q.type) || !topics[q.id] || pair.some(a => !a)) return 'context'
    const [a,b] = pair.map(answer => answer.value)
    if ([a,b].some(v => !Number.isInteger(v) || v < 0 || v >= q.options.length || v === chemistryOpenChoices[q.id])) return 'clarify'
    // The pilot records a single hobby. Different hobbies do not imply conflict.
    if (q.id === 'q36') return 'context'
    // "Independent home" includes an independent home near either family.
    if (q.id === 'q13' && a !== b && Math.max(a,b) === 1) return 'clarify'
    return a === b ? 'agree' : 'differ'
  }
  const i = lang === 'ar' ? 1 : 0
  return catalog.map(q => {
    const sectionLabel = sections[q.section]?.[i] ?? (i ? 'معلومات إضافية' : 'Background')
    const initialKind=classify(q)
    const score=['private','context'].includes(initialKind)?null:chemistryItemScore(q,...members.map(m=>m.answers[q.id]))
    const kind=['private','context'].includes(initialKind)?initialKind:score===null?'clarify':score===100?'agree':score>=60?'minor':'differ'
    const topic = topics[q.id]
    return {
      id: q.id, question: i ? q.ar : q.text, section: q.section, sectionLabel, kind, score,
      prompt: kind === 'private' || kind === 'context' ? '' : topic[i+2],
      title: topic?.[i] ?? sectionLabel
    }
  })
}


// Every scored question has the same maximum of 100. Average the raw marks,
// then round the overall result once. Unknown similarity never becomes zero.
function chemistrySummary(catalog,members){
 if(members?.length!==2||!members.every(m=>m.submitted&&m.answers))return null
 const en=adviserGuide(catalog,members,'en'),ar=new Map(adviserGuide(catalog,members,'ar').map(row=>[row.id,row]))
 const result={version:2,overall:null,compared:0,agree:[],minor:[],differ:[],clarify:[]}
 let points=0
 for(const row of en){
  if(!['agree','minor','differ','clarify'].includes(row.kind))continue
  const score=row.score
  result[row.kind].push({id:row.id,title:row.title,titleAr:ar.get(row.id).title,section:row.sectionLabel,sectionAr:ar.get(row.id).sectionLabel,score})
  if(row.score!==null){points+=row.score;result.compared++}
 }
 if(result.compared)result.overall=Math.round(points/result.compared)
 for(const key of ['minor','differ'])result[key].sort((a,b)=>a.score-b.score)
 return result
}
if(typeof module!=='undefined')module.exports={adviserGuide,chemistrySummary,chemistryItemScore}
