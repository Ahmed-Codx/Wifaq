// Only participant screens use this copy. Keep the shared question IDs and
// option order so each answer still means the same thing in an adviser review.
function participantQuestion(q,gender,allowMultiple=true){
 if(gender!=='M'&&gender!=='F')return q
 const man=gender==='M'
 const copy=(text,ar,options=q.options,optionsAr=q.optionsAr)=>({...q,text,ar,options,optionsAr})
 switch(q.id){
  case 'q1':
   return copy(q.text,q.ar,q.options,[...q.optionsAr.slice(0,2),man?'توفّيت زوجتي':'توفّي زوجي'])
  case 'q7':{
   const spouse=man?'wife':'husband',partner=man?'زوجتي المستقبلية':'زوجي المستقبلي'
   return allowMultiple
    ?copy(`Which age ranges would you consider for your future ${spouse}? Select all that apply.`,`ما الفئات العمرية التي أفضّلها ل${partner}؟ أختار كلّ ما يناسبني.`)
    :copy(`Which age range would you prefer for your future ${spouse}?`,`ما الفئة العمرية التي أفضّلها ل${partner}؟`)
  }
  case 'q8':
   return man
    ?copy('Would you consider marrying a woman who was married before?','هل أتقبّل الزواج بامرأة سبق لها الزواج؟',
      ['Yes','Only if she has no children','No'],['نعم','فقط إذا لم يكن لديها أبناء','لا'])
    :copy('Would you consider marrying a man who was married before?','هل أتقبّل الزواج برجل سبق له الزواج؟',
      ['Yes','Only if he has no children','No'])
  case 'q9':
   return man
    ?copy('Would you consider marrying a woman who smokes?','هل أتقبّل الزواج بامرأة تدخّن؟',
      ['Yes','Only if she smokes occasionally','No'],['نعم','فقط إن كانت تدخّن أحيانًا','لا'])
    :copy('Would you consider marrying a man who smokes?','هل أتقبّل الزواج برجل يدخّن؟',
      ['Yes','Only if he smokes occasionally','No'])
  case 'q10':
   return man
    ?copy('What minimum level of education would you like your wife to have?','ما الحدّ الأدنى للمؤهّل الدراسي الذي أفضّله لزوجتي المستقبلية؟')
    :copy('What minimum level of education would you like your husband to have?','ما الحدّ الأدنى للمؤهّل الدراسي الذي أفضّله لزوجي المستقبلي؟')
  case 'q11':
   return {...q,
    text:man?'Would you be comfortable with your wife working away from home for days at a time?':'Would you be comfortable with your husband working away from home for days at a time?',
    ar:man?'هل أتقبّل غياب زوجتي لأيام بسبب العمل؟':'هل أتقبّل غياب زوجي لأيام بسبب العمل؟',
    whyAr:'يمكن للمستشار الأسري توضيح مدّة الغياب إذا كانت المناوبات القصيرة وحدها مقبولة.'
   }
  case 'q13':
   return copy(q.text,q.ar,
    man?['Independent home','Independent, near my family','Our own section in my family’s home','Open to any of these']
       :['Independent home','Independent, near my husband’s family','Our own section in my husband’s family home','Open to any of these'],
    man?['في منزل مستقل','في منزل مستقل قريب من أهلي','في قسم مستقل من منزل أهلي','جميع الخيارات واردة']
       :['في منزل مستقل','في منزل مستقل قريب من أهل زوجي','في قسم مستقل من منزل أهل زوجي','جميع الخيارات واردة'])
  case 'q15':
   return man
    ?copy('Before having children, how do you picture your wife’s work life?','كيف أتصوّر عمل زوجتي قبل الإنجاب؟',
      ['She works full time','She works part time','She does not work','It’s her decision'])
    :copy('Before having children, how do you picture your work life?','كيف أتصوّر عملي قبل الإنجاب؟',
      ['I work full time','I work part time','I do not work','It’s my decision'],
      ['أعمل بدوام كامل','أعمل بدوام جزئي','لا أعمل','القرار لي'])
  case 'q16':
   return man
    ?copy('If you have a child, how do you picture your wife’s work life afterwards?','إذا رُزقنا بطفل، كيف أتصوّر عمل زوجتي بعد ولادته؟',
      ['She continues full time','She works part time or flexibly','She stops working','It’s her decision'])
    :copy('If you have a child, how do you picture your work life afterwards?','إذا رُزقنا بطفل، كيف أتصوّر عملي بعد ولادته؟',
      ['I continue full time','I work part time or flexibly','I stop working','It’s my decision'],
      ['أواصل العمل بدوام كامل','أعمل بدوام جزئي أو مرن','أتوقّف عن العمل','القرار لي'])
  case 'q17':
   return man
    ?copy('If your wife earns a salary, how do you see it being used?','إذا كان لزوجتي راتب، كيف أتصوّر استخدامه؟',
      ['She keeps it all','She contributes part to the household','We share it all','We decide together'])
    :copy('If you earn a salary, how do you see it being used?','إذا كان لي راتب، كيف أتصوّر استخدامه؟',
      ['I keep it all','I contribute part to the household','We share it all','We decide together'],
      ['أحتفظ به كاملًا','أساهم بجزء منه في مصاريف المنزل','نتشاركه كاملًا','نقرّر معًا'])
  case 'q18':
   return copy('Who would you like to manage the household budget?',q.ar,
    [man?'Me':'My husband','Both of us','Whoever is better at it'],
    [man?'أنا':'زوجي',...q.optionsAr.slice(1)])
  case 'q23':
   return copy('If you have children, who would you prefer to care for them during work hours?','إذا رُزقنا بأطفال، من أفضّل أن يرعاهم خلال ساعات العمل؟',
    [...q.options.slice(0,3),man?'My wife stays home with them':'I stay home with them'],
    [...q.optionsAr.slice(0,3),man?'أفضّل أن تتفرّغ زوجتي لرعايتهم':'أفضّل أن أتفرّغ لرعايتهم'])
  case 'q28':
   return man
    ?copy('How do you picture your wife dressing in public?','كيف أتصوّر لباس زوجتي في الأماكن العامة؟')
    :copy('What would you prefer to wear in public?','ماذا أفضّل أن أرتدي في الأماكن العامة؟',
      [...q.options.slice(0,2),'My choice'],[...q.optionsAr.slice(0,2),'الخيار لي'])
  case 'q36':
   return allowMultiple?q:copy('Which of these interests you most?','أيّ هذه الاهتمامات أقرب إليّ؟')
  default:return q
 }
}
