function chemistryPanel(adviser){
 const c=data.case,r=c.chemistry
 if(!r)return adviser?`<section class="chemistry"><div class="eyebrow">${t('Adviser only','للمستشار فقط')}</div><h2>${t('Chemistry report','تقرير التقارب')}</h2><p>${t('Available after both participants review and submit their questionnaires.','يظهر بعد مراجعة الطرفين للاستبيان وإرساله.')}</p></section>`:''
 const graded=r.version>=2
 const needsUpdate=adviser&&c.chemistryNeedsUpdate
 const title=row=>lang==='ar'?row.titleAr:row.title
 const groups=[
  ['agree',t('Matching choices','اختيارات متطابقة')],
  ...(graded?[['minor',t('Small differences','اختلافات بسيطة')]]:[]),
  ['differ',graded?t('Differences to explore','اختلافات للاستعراض'):t('Where you differ','نقاط الاختلاف')],
  ['clarify',t('Needs clarification','بحاجة إلى توضيح')]
 ]
 return `<section class="chemistry" aria-labelledby="chemistryTitle">
  <div class="spread"><div class="eyebrow">${adviser?t('Adviser preview','معاينة المستشار'):t('Shared by your adviser','نشره المستشار لكما')}</div>
   ${adviser?`<span class="status">${needsUpdate?t('Earlier version shared','نُشرت نسخة سابقة'):c.chemistryPublished?t('Published to both','منشور للطرفين'):t('Private','خاص')}</span>`:''}</div>
  <h2 id="chemistryTitle">${t('Chemistry report','تقرير التقارب')}</h2>
  <div class="chemistryScore"><strong>${r.overall===null?'—':e(r.overall)+'%'}</strong><div><b>${t('Questionnaire alignment','التقارب في الاستبيان')}</b><small>${r.overall===null?t('No comparable choices','لا توجد اختيارات قابلة للمقارنة'):t(`Based on ${r.compared} comparable choices`,`بناءً على ${r.compared} اختيارًا قابلًا للمقارنة`)}</small></div></div>
  <div class="chemistryTopics">${groups.map(([kind,label])=>`<details><summary><b>${label}</b><span>${(r[kind]||[]).length}</span></summary>
   ${(r[kind]||[]).length?`<ul>${r[kind].map(row=>`<li>${e(title(row))}<bdi class="itemMark" dir="ltr">${graded&&row.score!==null&&row.score!==undefined?e(Math.round(row.score*10)/10)+'/100':''}</bdi></li>`).join('')}</ul>`:`<p>${t('No topics in this group.','لا توجد مواضيع في هذه المجموعة.')}</p>`}</details>`).join('')}</div>
  <details class="chemistryMethod"><summary>${t('How this percentage is calculated','كيف تُحسب النسبة؟')}</summary><p>${t(graded?'Every scored question has a maximum of 100 and contributes equally to the average. Ordered choices use their distance and categorical choices use preset comparison rules. 100 means matching choices, 60–99 indicates a small difference, and below 60 suggests a difference to explore. Unclear, written, open, health and private answers are excluded. These prototype rules have not been validated to predict marriage outcomes.':'Identical explicit choices divided by all comparable choices. Written, open, health and private answers are excluded. This measure has not been validated to predict marriage outcomes.',graded?'العلامة القصوى لكل سؤال محسوب هي ١٠٠ ويساهم بالتساوي في المتوسط. تُحسب المسافة بين الخيارات المرتّبة وتُستخدم قواعد مقارنة محدّدة للفئات. ١٠٠ للاختيارات المتطابقة، و٦٠–٩٩ لاختلاف بسيط، وأقل من ٦٠ لاختلاف يستحق الاستعراض. تُستثنى الإجابات غير الواضحة والمكتوبة والمفتوحة والصحية والخاصة. هذه القواعد تجريبية ولم تُعتمد للتنبؤ بنتائج الزواج.':'عدد الاختيارات الصريحة المتطابقة مقسومًا على جميع الاختيارات القابلة للمقارنة. تُستثنى الإجابات المكتوبة والمفتوحة والصحية والخاصة. لم يُعتمد هذا المؤشر علميًا للتنبؤ بنتائج الزواج.')}</p></details>
  ${adviser?`<div class="chemistryShare">${c.chemistryPublished&&!needsUpdate?
   `<p>${t('Both participants can see the percentage and these topic lists. Their individual answers stay private.','يرى الطرفان النسبة وقوائم المواضيع هذه، وتبقى إجابة كل طرف خاصة.')}</p>${button('hide-chemistry','Stop sharing report','إيقاف مشاركة التقرير',true)}<small>${t('Stopping sharing cannot recall a copy already seen or saved.','لا يمكن سحب نسخة سبق الاطلاع عليها أو حفظها.')}</small>`:
   `${needsUpdate?`<p class="notice">${t('An earlier calculation is shared with both participants. Review these graded marks and republish to update their report.','يرى الطرفان تقريرًا بالحساب السابق. راجع العلامات المتدرّجة ثم أعد النشر لتحديث تقريرهما.')}</p>`:''}<p>${t('Publishing shares this percentage and topic lists with both people. Individual answers and private disclosures stay out of the shared report.','ينشر هذا الإجراء النسبة وقوائم المواضيع للطرفين. لا يتضمن التقرير المشترك إجابات الأفراد أو الإفصاحات الخاصة.')}</p><label><input id="chemistryConfirm" type="checkbox">${t('I reviewed the summary and approve sharing it with both participants.','راجعت الملخص وأوافق على نشره للطرفين.')}</label>${r.overall===null?'':button('publish-chemistry',needsUpdate?'Republish updated report':'Publish to both participants',needsUpdate?'إعادة نشر التقرير المحدّث':'نشر التقرير للطرفين')}`}${needsUpdate?button('hide-chemistry','Stop sharing earlier report','إيقاف مشاركة التقرير السابق',true):''}</div>`:''}
 </section>`
}
