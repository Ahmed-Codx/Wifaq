// A bilingual nearest-neighbour classifier, trained entirely on public question
// text and examples. A similarity match retrieves evidence, never a verdict.
function sessionModel(questions, en, ar) {
  const examples = {
    q13: ['our own place house apartment housing where to live | بيت شقة نسكن سكن منزل مستقل', 'our own home away from family|سكن مستقل','near his parents|قريب من أهله','live with his family|مع أهله في نفس البيت'],
    q14: ['housework maid household chores | شغل البيت خادمة عاملة منزلية'],
    q15: ['job career before we have kids | الوظيفة قبل الأطفال'],
    q16: ['career work after having a baby | العمل بعد الولادة'],
    q17: ['salary income contributions expenses splitting bills | الراتب الدخل مصاريف البيت'],
    q18: ['budget managing household finances who handles money | من يدير الميزانية حسابات البيت إدارة المال','husband manages the money|الزوج يدير الميزانية','share the budget manage together|ندير الميزانية مع بعض'],
    q19: ['saving spending priorities financial habits | نصرف ندخر توفير فلوس ادخار','put money aside first save for the future|أوفر أول شي ادخر للمستقبل','balance spending and saving|توازن الصرف والادخار','spend now enjoy today|استمتع اليوم اصرف الحين'],
    q20: ['wedding guests reception ceremony | عرس حفل الزواج المعازيم','small intimate wedding|عرس صغير','medium wedding|عرس متوسط','big wedding|عرس كبير'],
    q21: ['how many kids family size | كم طفل عدد العيال','one or two children|طفل أو طفلين','three or four kids|ثلاثة أو أربعة أطفال','five or more children|خمسة أطفال أو أكثر'],
    q22: ['timing when to have our first baby | متى ننجب أول مولود'],
    q23: ['daycare nursery babysitting | حضانة رعاية الأطفال مربية'],
    q24: ['family expectations parents influence decisions | تدخل الأهل رأي الوالدين القرارات العائلية'],
    q25: ['family visits seeing relatives parents weekends | زيارة الأهل | زيارة الوالدين نزور الأهل الزيارات','every day|كل يوم','a few times each week|عدة مرات في الأسبوع','once a week|مرة في الأسبوع','once a month|مرة في الشهر'],
    q26: ['elderly parent moving in | سكن الوالدين معنا'],
    q42: ['guests coming over advance notice | موعد الضيوف قبل الزيارة'],
    q43: ['privacy with parents family boundaries | حدود الأهل خصوصية الخلافات'],
    q27: ['religion worship faith religious practice | التدين العبادة الالتزام الديني'],
    q28: ['clothing abaya dress | لباس عباية نقاب'],
    q29: ['music songs entertainment | الموسيقى أغاني'],
    q30: ['mixed events gatherings | تجمعات مختلطة'],
    q45: ['prayer times when out | الصلاة خارج البيت'],
    q46: ['reading quran | قراءة القرآن'],
    q47: ['religious differences | اختلاف الفتاوى'],
    q48: ['ramadan evenings | ليالي رمضان'],
    q31: ['holidays travel abroad | سفر إجازات'],
    q32: ['weekend activities | عطلة نهاية الأسبوع'],
    q33: ['socialising outings parties | علاقات اجتماعية مناسبات'],
    q49: ['personal space alone time in the evening | مساحة شخصية وقت لنفسي'],
    q50: ['publishing photos social media | نشر الصور وسائل التواصل'],
    q34: ['conflict arguments disagreement communication | حل الخلافات وقت الزعل نقاش','talk immediately|نتكلم فورا','calm down first|نهدأ أولا','family help|نستعين بالأهل'],
    q35: ['love affection showing care | أظهر الحب الاهتمام'],
    q51: ['how long a break after an argument | متى نرجع للنقاش'],
    q52: ['family counselling therapy help | استشارة أسرية'],
    q36: ['interests hobbies | اهتمامات هوايات']
  }
  const normal = text => text.toLowerCase().normalize('NFKC').replace(/[\u064b-\u065f\u0670ـ]/g,'').replace(/[آأإ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
  const omit = new Set('and or my me us the in of at our for we so are would rather to about an is it be with as can i want like prefer really think that should a من ما في على او و مع ان عن انا احب ابي افضل نبي ابغي'.split(' '))
  function features(text) {
    const words=normal(text).split(' ').filter(w=>w&&!omit.has(w)), out=new Map()
    function add(k,v){out.set(k,(out.get(k)||0)+v)}
    words.forEach((w,i)=>{
      const stem=w.replace(/^ال(?=.{3})/u,'')
      add(stem,1)
      if(i>0)add(words[i-1]+' '+w,.52)
      if(stem.length>=4)for(let j=0;j<=stem.length-3;j++)add('#'+stem.slice(j,j+3),.22)
    })
    return out
  }
  const samples=[], frequency=new Map()
  function sample(id,option,value) {
    for(const text of value.split('|')){
      const f=features(text)
      if(!f.size)continue
      samples.push({id,option,f})
      for(const k of f.keys())frequency.set(k,(frequency.get(k)||0)+1)
    }
  }
  for(const q of questions){
    if(!examples[q.id]||q.type==='P'||q.scoring==='private')continue
    for(const row of [en,ar].map(rows=>rows.find(r=>r.id===q.id))){
      if(!row?.prompt)continue
      for(const str of [row.title,row.question,row.prompt,row.sectionLabel])sample(q.id,null,str)
    }
    for(const [i,v] of examples[q.id].entries())sample(q.id,i===0?null:i-1,v)
    for(const [i,v] of q.options.entries())sample(q.id,i,v+'|'+q.optionsAr[i])
  }
  function vector(f){
    let length=0
    for(const [key,value] of f){
      const x=value*(1+Math.log((samples.length+1)/(1+(frequency.get(key)||0))))
      f.set(key,x)
      length+=x*x
    }
    const norm=Math.sqrt(length)||1
    for(const [key,v] of f)f.set(key,v/norm)
    return f
  }
  for(const s of samples)vector(s.f)
  function rank(text,id){
    const f=vector(features(text)), scores=new Map()
    for(const s of samples){
      if(id&&(s.id!==id||s.option===null))continue
      let similarity=0
      for(const [key,v] of s.f)similarity+=v*(f.get(key)||0)
      const label=id?s.option:s.id
      if(similarity>(scores.get(label)||0))scores.set(label,similarity)
    }
    return [...scores].sort((a,b)=>b[1]-a[1])
  }
  function predict(str,id){
    // Negation, uncertainty and ambiguity are poor fits for vector similarity.
    if(!str || /[?؟]/.test(str)||/(?:^| )(?:not|don t|never|no|wouldn t|won t|cannot|can t|isn t|didn t|maybe|unsure|either|except|unless|instead|but|لا|ما|مش|مو|مب|لن|لست|يمكن|ماني|بدون|لكن|مادري|غير|ممكن|الا|وليس)(?: |$)/u.test(normal(str)))return null
    const [first,second]=rank(str,id)
    if(!first||first[1]<.51||first[1]-(second?.[1]||0)<.19)return null
    return first[0]
  }
  return {rank,predict}
}

function compareInterpretations(row, pair, model, questions, locale) {
  const indices=pair.map(a=>Number.isInteger(a?.value)?a.value:model.predict(a?.custom,row.id))
  if(indices.includes(null))return {kind:'clarify',indices}
  // Reuse the guide's checks for noncommittal choices and overlapping options.
  const synthetic=indices.map(value=>({submitted:true,answers:{[row.id]:{value}}}))
  const comparison=adviserGuide(questions.filter(q=>q.id===row.id),synthetic,locale)[0]
  return {kind:['agree','minor','differ'].includes(comparison?.kind)?comparison.kind:'clarify',indices,score:comparison?.score??null}
}
