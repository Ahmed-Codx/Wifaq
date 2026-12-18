function processMap(){
 const match=[
  t('اختيار «أبحث عن شريك» ثم التسجيل بالاسم والجنس','Choose “Looking for a partner”, then enter a name and gender'),
  t('استبيان خاص وأولويات، ثم مراجعة وإرسال','Private questionnaire, priorities, review and submission'),
  t('ترشيحات ثم اختيار وقبول متبادل','Suggested matches, selection and mutual acceptance'),
  t('جلسة واحدة اختيارية قبل الخِطبة، بموافقة الطرفين ووليّ أمر من كل أسرة','One optional conversation before engagement, with both participants’ and both guardians’ approval'),
  t('قرار منفصل لكل طرف ثم لقاء الأسرتين وتسجيل الخِطبة','Independent decisions, family meeting and engagement record'),
  t('الانتقال للمرحلة الثانية بالاستبيانات نفسها دون إعادتها','Continue to phase two with the same submitted questionnaires')
 ]
 const direct=[
  t('اختيار «لدينا شريك» ثم التسجيل بالاسم والجنس','Choose “We have a partner”, then enter a name and gender'),
  t('إدخال الاسم الأول للشريك · دعوة محاكاة','Enter the partner’s first name · Invitation is simulated'),
  t('كل طرف يجيب ويراجع ويرسل استبيانه بشكل منفصل','Each person privately answers, reviews and submits their questionnaire'),
  t('المستشارة ترى المقارنة · لا ترشيحات ولا استبيان إضافي','Adviser sees the comparison · No matchmaking or additional questionnaire')
 ]
 const common=[
  t('موافقات جديدة لجلسات الخِطبة من الطرفين ووليّ أمر من كل أسرة','Fresh engagement-session consent from both participants and a guardian on each side'),
  t('تراجع المستشارة درجات الاتفاق والفجوات والاستبيانين بشكل خاص','Adviser privately reviews alignment, gaps and both submissions'),
  t('تختار المواضيع والموعد: تعزيز الاتفاق وتوضيح الاختلافات','Adviser chooses topics and time to build on agreements and explore differences'),
  t('جلسة مشتركة مع المستشارة والموضوع ظاهر على الشاشة','Joint session with the adviser and the active topic on screen'),
  t('ملخّص مشترك وملاحظات خاصة · ثم جلسة تالية حسب الخطة','Shared recap and private notes · Then the next session in the plan'),
  t('تقرير استشاري بالأسباب والخطوات التالية بعد مراجعة المستشارة','Adviser reviews the work and issues an opinion, reasons and next steps'),
  t('عرض التقرير أو تنزيله ثم تقييم وِفاق وملاءمته للمجتمع','View or download the report, then rate Wifaq and its community fit')
 ]
 const column=(title,rows,kind)=>`<section class="mapLane ${kind}"><h2>${title}</h2><ol>${rows.map(r=>`<li>${r}</li>`).join('')}</ol></section>`
 return `<div class="processMap"><div class="mapGrid">${column(t('١ · الاختيار والتوافق','1 · Selecting & matching'),match,'mapMatch')}${column(t('الدخول مباشرة للخِطبة','Direct entry to engagement'),direct,'mapDirect')}</div>
 ${column(t('٢ · الخِطبة · المسار المشترك','2 · Engagement · Shared route'),common,'mapShared')}
 <p class="mapReuse">${t('يُعاد استخدام الإجابات المرسلة فقط. تبقى الإجابات والملاحظات الخاصة للمستشارة. يستطيع أي طرف طلب دعم خاص أو الانسحاب.','Only submitted answers are reused. Private answers and adviser notes stay out of participant reports. Either person can request private support or withdraw.')}</p>
 <details><summary>${t('مرجع عدد الجلسات','Session-count reference')}</summary><p>${t('صيغة PREP المنشورة تتضمن ست جلسات أسبوعية، مدّة كل منها ساعتان إلى ساعتين ونصف. نستخدمها كمرجع تخطيطي تجريبي، وليست حدًا علميًا يثبت كفاية التعرّف لكل زوجين. يحتاج تطبيق وِفاق إلى مراجعة مختص وتحقق محلي.','A published PREP format uses six weekly sessions of 2–2.5 hours. It is a draft planning reference, not a proven minimum for knowing a partner. Wifaq needs professional review and local validation.')}</p><a href="https://www.ncbi.nlm.nih.gov/books/NBK236314/" target="_blank" rel="noopener">${t('قراءة المرجع','Read reference')}</a></details>
 <small>${t('النموذج الحالي يحاكي الهوية والطرف الآخر والموافقات والمكالمات والذكاء الاصطناعي والرأي المهني.','The current prototype simulates identity, the partner, approvals, calls, AI and professional advice.')}</small></div>`
}
