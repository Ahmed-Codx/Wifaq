// Public walkthrough. These identities are fixtures, never credentials.
const accountIds=['B','A','advisor']
const adviserAccount=()=>model.account==='advisor'
const themeFor=id=>id==='advisor'?'premium':id==='A'?'heritage':'contemporary'
const inStaffView=()=>['cases','advisor','engagement-advisor'].includes(model.returnTo||model.screen)
const theme=()=>themeFor(inStaffView()?'advisor':model.account||model.preview)
const accountName=id=>id==='advisor'?t('نورة','Noura'):local(demoName(person(id)))
const accountRole=id=>id==='advisor'?t('المستشارة الأسرية','Family adviser'):id==='A'?t('مشارك','Male participant'):t('مشاركة','Female participant')
const markFor=style=>art[style+'Logo']||art.logo
function applyTheme(){
 const style=theme()
 document.documentElement.dataset.theme=style
 document.querySelector('meta[name=theme-color]').content={heritage:'#fdf9ef',contemporary:'#fffbf9',premium:'#fcfbf8'}[style]
 document.querySelector('link[rel=icon]').href=markFor(style)
 const logo=$('.logo img')
 if(logo)logo.src=markFor(style)
}
function sampleSignin(){
 const id=model.preview
 return `<form data-form="signin" class="signIn" autocomplete="off">
  <fieldset><legend>${t('اختر حسابًا تجريبيًا','Choose a demo account')}</legend>
   ${accountIds.map(k=>`<button type="button" class="accountRow" data-act="account:${k}" aria-pressed="${id===k}">
    <span class="monogram" aria-hidden="true">${k==='advisor'?icon('headset',22):accountName(k).slice(0,1)}</span>
    <span><b>${accountName(k)}</b><small>${accountRole(k)}</small></span>
    <i aria-hidden="true">${icon('check',14)}</i>
   </button>`).join('')}
  </fieldset>
  ${submit(t('الدخول بالهوية الرقمية','Sign in with UAE PASS'),'fingerprint')}
  <small class="accessNote">${icon('lock-keyhole',15)}<span>${t('محاكاة فقط · دون بيانات حقيقية','Simulated sign-in · No real credentials')}</span>
  <button type="button" data-act="privacy" aria-label="${t('الخصوصية والعدّادات','Privacy and counters')}">${icon('circle-help',17)}</button></small>
 </form>`
}
function signin(){
 return `<div class="notice privateEntry"><b>${t('التجربة الخاصة للأزواج','Private couples trial')}</b><p><a href="/private">${t('دخول المشارك برمزه الخاص','Participant sign-in with private code')}</a> · <a href="/adviser">${t('دخول المستشار الأسري','Adviser sign-in')}</a></p><small>${t('للحساب الجديد، اطلب دعوة من المستشار. النموذج أدناه للعرض التجريبي فقط.','For a new account, ask your adviser for an invitation. The form below is for the public demo only.')}</small></div><form data-form="customSignin" class="signIn customSignIn" autocomplete="off">
 <label class="field">${t('اسمك','Your name')}<input name="displayName" required maxlength="40" dir="auto" autocomplete="given-name" placeholder="${t('الاسم الأول أو اسم مستعار','First name or nickname')}"></label>
 <fieldset class="genderPicker"><legend>${t('الجنس','Gender')}</legend>
 ${['A','B'].map(id=>`<label><input type="radio" name="gender" value="${id}" required ${model.preview===id?'checked':''}><span>${id==='A'?t('ذكر','Male'):t('أنثى','Female')}</span></label>`).join('')}
 </fieldset>
 ${submit(t('ابدأ رحلتك','Start your journey'),'user-round')}
 <small class="customNote">${t('يبقى اسمك في هذا التبويب فقط. نعدّ التسجيل والإتمام بمعرّف متصفّح مجهول.','Your name stays in this tab. Sign-ups and finishes use an anonymous browser ID.')}</small>
 </form><details class="sampleAccounts"><summary>${t('حسابات العرض والمستشارة','Demo accounts and adviser')}</summary>${sampleSignin()}</details>`
}
function customSignIn(data){
 const display=String(data.displayName||'').trim().replace(/[\u0000-\u001f\u007f]/g,'').slice(0,40)
 if(!display||!['A','B'].includes(data.gender)||model.account)return
 model.preview=data.gender
 signIn(display)
}
function pickAccount(id){
 if(model.account||!accountIds.includes(id))return
 model.preview=id
 applyTheme()
 for(const b of document.querySelectorAll('.accountRow'))b.setAttribute('aria-pressed',b.dataset.act==='account:'+id)
 for(const image of document.querySelectorAll('.accountArt img'))image.classList.toggle('selected',image.dataset.scene===theme())
 storeState()
}
function signIn(displayName){
 if(model.account||!accountIds.includes(model.preview))return
 const id=model.preview,entry=model.entry
 model=fresh()
 model.account=model.preview=id
 if(adviserAccount()){
  // Standalone adviser access starts with an independent fictional case, never a participant's draft.
  const db=model.db
  Matching.select(db,questions,'B','A',true,now())
  const c=Matching.respond(db,'A',true,now())
  Object.assign(c,{sessions:[],recommendations:{},decisions:{},stages:{}})
  setStage(c,'decision')
  return navigate('cases')
 }
 model.id=id
 if(typeof displayName==='string'){model.displayName=displayName;model.customIdentity=true}
 countStep('register')
 if(entry==='engagement'){model.process='engagement';model.route='engagement';return navigate('register')}
 if(entry==='matching'){model.process='matching';model.route='find';return navigate('intro')}
 navigate('paths')
}
function pathScreen(){
 return `<img class="inset choiceImage" src="${art[theme()]}" alt="">
 <div class="eyebrow">${t('أهلًا، ','Welcome, ')}${accountName(model.account)}</div>
 ${heading(t('أي رحلة تناسبك؟','Which journey is right for you?'))}
 ${pathChoices()}`
}
function accountVisual(){
 return `<figure class="portico accountArt">${['heritage','contemporary','premium'].map(style=>`<img alt="" src="${art[style]}" data-scene="${style}" class="${theme()===style?'selected':''}">`).join('')}</figure>`
}
function accountBar(){
 const label=accountName(staff()?'advisor':model.account)
 return btn('menu',label,staff()?'headset':'user-round','link userMenu',`aria-haspopup="dialog" aria-label="${label} · ${t('قائمة الحساب','Account menu')}"`)
}
function staffRail(){
 if(current()?.engagement)return `<aside class="rail staffRail"><div class="staffIdentity"><b>${accountName('advisor')}</b><small>${accountRole('advisor')}</small></div><nav>${link('eng-adviser',t('حالة الخِطبة','Engagement case'),'clipboard-list')}${link('eng-participant',t('عرض المشارك','Participant view'),'user-round')}</nav></aside>`

 return `<aside class="rail staffRail">
 <div class="staffIdentity"><b>${accountName('advisor')}</b><small>${accountRole('advisor')}</small></div>
 <nav aria-label="${t('مساحة المستشارة','Adviser workspace')}">
 ${btn('cases',t('حالاتي','My cases'),'clipboard-list','link',model.screen==='cases'?'aria-current="page"':'')}
 ${!adviserAccount()?link('tracker',t('عرض المشارك','Participant view'),'user-round'):link('signout',t('تسجيل الخروج','Sign out'),'log-out')}
 </nav></aside>`
}
function desk(){
 const c=current()
 return `<section class="deskIntro">
 <div class="deskCopy"><div class="eyebrow">${t('مساحة المستشارة','Adviser workspace')}</div>
 <h1>${t('أهلًا، نورة','Welcome, Noura')}</h1>
 <small>${date(now())}</small></div>
 <img alt="" src="${art.premium}"></section>
 <div class="split caseHeading"><h2>${t('حالاتي','My cases')}</h2><small>${t('حالة تجريبية واحدة','1 sample case')}</small></div>
 <button class="caseRow" data-act="advisor"><span class="caseNo"><bdi>${escape(c.id)}</bdi></span>
 <span><b>${c.recommendations[1]?t('حُفظت التوصية','Recommendation saved'):t('مراجعة الاستبيان','Questionnaire review')}</b>
 <small>${t('أرسل الطرفان إجاباتهما','Both participants submitted')} · ${t('للمراجعة بحلول ','Review by ')}${date(c.due)}</small></span>${chevron()}</button>
 ${btn('demoJump:engagementAdviser',t('عرض حالة خِطبة تجريبية','Open sample engagement case'),'headset','secondary')}
 <div class="quiet">${icon('lock-keyhole',16)}${t('بيانات تجريبية · للمستشارة فقط','Fictional case · Adviser only')}</div>`
}
function staffCase(){
 const c=current()
 if(c.engagement)return engagementAdviser()
 return Advisor.render(c,envFor(c))+(adviserAccount()?goBack('cases',t('حالاتي','My cases')):goBack('tracker',t('العودة إلى المشارك','Back to participant')))
}
