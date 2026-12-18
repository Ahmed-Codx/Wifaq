function chemistryPanel(adviser){
 const c=data.case,r=c.chemistry
 if(!r)return adviser?`<section class="chemistry"><div class="eyebrow">${t('Adviser only','للمستشار فقط')}</div><h2>${t('Chemistry report','تقرير التقارب')}</h2><p>${t('Available after both participants review and submit their questionnaires.','يظهر بعد مراجعة الطرفين للاستبيان وإرساله.')}</p></section>`:''
 const title=row=>lang==='ar'?row.titleAr:row.title
 const groups=[
  ['agree',t('Where you agree','نقاط الاتفاق')],
  ['differ',t('Where you differ','نقاط الاختلاف')],
  ['clarify',t('To discuss','مواضيع للاستعراض')]
 ]
 return `<section class="chemistry" aria-labelledby="chemistryTitle">
  <div class="spread"><div class="eyebrow">${adviser?t('Adviser preview','معاينة المستشار'):t('Shared by your adviser','نشره المستشار لكما')}</div>
   ${adviser?`<span class="status">${c.chemistryPublished?t('Published to both','منشور للطرفين'):t('Private','خاص')}</span>`:''}</div>
  <h2 id="chemistryTitle">${t('Chemistry report','تقرير التقارب')}</h2>
  <div class="chemistryScore"><strong>${r.overall===null?'—':e(r.overall)+'%'}</strong><div><b>${t('Questionnaire alignment','التقارب في الاستبيان')}</b><small>${r.overall===null?t('No comparable choices','لا توجد اختيارات قابلة للمقارنة'):t(`Based on ${r.compared} comparable choices`,`بناءً على ${r.compared} اختيارًا قابلًا للمقارنة`)}</small></div></div>
  <div class="chemistryTopics">${groups.map(([kind,label])=>`<details><summary><b>${label}</b><span>${r[kind].length}</span></summary>
   ${r[kind].length?`<ul>${r[kind].map(row=>`<li>${e(title(row))}</li>`).join('')}</ul>`:`<p>${t('No topics in this group.','لا توجد مواضيع في هذه المجموعة.')}</p>`}</details>`).join('')}</div>
  <details class="chemistryMethod"><summary>${t('How this percentage is calculated','كيف تُحسب النسبة؟')}</summary><p>${t('Identical explicit choices divided by all comparable choices. Written, open, health and private answers are excluded. This measure has not been validated to predict marriage outcomes.','عدد الاختيارات الصريحة المتطابقة مقسومًا على جميع الاختيارات القابلة للمقارنة. تُستثنى الإجابات المكتوبة والمفتوحة والصحية والخاصة. لم يُعتمد هذا المؤشر علميًا للتنبؤ بنتائج الزواج.')}</p></details>
  ${adviser?`<div class="chemistryShare">${c.chemistryPublished?
   `<p>${t('Both participants can see the percentage and these topic lists. Their individual answers stay private.','يرى الطرفان النسبة وقوائم المواضيع هذه، وتبقى إجابة كل طرف خاصة.')}</p>${button('hide-chemistry','Stop sharing report','إيقاف مشاركة التقرير',true)}<small>${t('Stopping sharing cannot recall a copy already seen or saved.','لا يمكن سحب نسخة سبق الاطلاع عليها أو حفظها.')}</small>`:
   `<p>${t('Publishing shares this percentage and topic lists with both people. Individual answers and private disclosures stay out of the shared report.','ينشر هذا الإجراء النسبة وقوائم المواضيع للطرفين. لا يتضمن التقرير المشترك إجابات الأفراد أو الإفصاحات الخاصة.')}</p><label><input id="chemistryConfirm" type="checkbox">${t('I reviewed the summary and approve sharing it with both participants.','راجعت الملخص وأوافق على نشره للطرفين.')}</label>${r.overall===null?'':button('publish-chemistry','Publish to both participants','نشر التقرير للطرفين')}`}</div>`:''}
 </section>`
}
