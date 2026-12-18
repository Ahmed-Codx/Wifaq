'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const vm=require('node:vm')
const read=name=>readFileSync(join(__dirname,name),'utf8')
const catalog=require('./questions.json')
const source=read('gender.js')
const participantQuestion=vm.runInNewContext(source+'\nparticipantQuestion')
const get=(id,gender,multiple)=>participantQuestion(catalog.find(q=>q.id===id),gender,multiple)

test('participant wording preserves every question, scoring rule, option count and neutral adviser copy',()=>{
 const original=structuredClone(catalog)
 for(const q of catalog){
  assert.equal(participantQuestion(q),q)
  for(const gender of ['M','F']){
   for(const multiple of [true,false]){
    const view=participantQuestion(q,gender,multiple)
    for(const key of Object.keys(q)){
     if(!['text','ar','options','optionsAr','whyAr'].includes(key))assert.deepEqual(view[key],q[key])
    }
    for(const key of ['options','optionsAr']){
     assert.equal(view[key].length,q[key].length,q.id)
     assert.ok(view[key].every(label=>typeof label==='string'&&label.trim()),q.id)
    }
    assert.doesNotMatch(view.text,/[\u0600-\u06ff]/)
   }
  }
 }
 assert.deepEqual(catalog,original)
})

test('partner preferences and Arabic pronouns reflect the other person',()=>{
 for(const [gender,en,ar] of [['M',/wife|woman/,/زوجتي|امرأة/],['F',/husband|\bman\b/,/زوجي|رجل/]]){
  for(const id of ['q7','q8','q9','q10','q11']){
   assert.match(get(id,gender).text,en)
   assert.match(get(id,gender).ar,ar)
  }
  assert.match(get('q7',gender).text,/Select all/)
  assert.doesNotMatch(get('q7',gender,false).text,/Select all/)
  assert.doesNotMatch(get('q36',gender,false).ar,/ثلاثة/)
 }
 assert.match(get('q8','M').optionsAr[1],/لديها/)
 assert.match(get('q8','F').optionsAr[1],/لديه /)
 assert.match(get('q9','M').optionsAr[1],/تدخّن/)
 assert.match(get('q9','F').optionsAr[1],/يدخّن/)
})

test('the same answer index expresses the same plan from both perspectives',()=>{
 for(const [id,index,man,woman,manAr,womanAr] of [
  ['q13',1,/my family/,/my husband’s family/,/أهلي/,/أهل زوجي/],
  ['q15',0,/She works full/,/I work full/,/تعمل بدوام كامل/,/أعمل بدوام كامل/],
  ['q16',2,/She stops/,/I stop/,/تتوقّف/,/أتوقّف/],
  ['q17',1,/She contributes/,/I contribute/,/تساهم/,/أساهم/],
  ['q18',0,/^Me$/,/My husband/,/أنا/,/زوجي/],
  ['q23',3,/My wife stays/,/I stay/,/تتفرّغ زوجتي/,/أتفرّغ/],
  ['q28',2,/Her choice/,/My choice/,/الخيار لها/,/الخيار لي/]
 ]){
  assert.match(get(id,'M').options[index],man,id)
  assert.match(get(id,'F').options[index],woman,id)
  assert.match(get(id,'M').optionsAr[index],manAr,id)
  assert.match(get(id,'F').optionsAr[index],womanAr,id)
 }
 for(const id of ['q15','q16','q17','q28']){
  assert.match(get(id,'M').text,/wife/)
  assert.match(get(id,'M').ar,/زوجتي/)
  assert.doesNotMatch(get(id,'F').text,/wife/)
  assert.doesNotMatch(get(id,'F').ar,/زوجتي|الزوجة/)
 }
})

test('demo follows the active participant when switching sides, including review',()=>{
 const run=vm.runInNewContext([read('engine.js'),source,read('flow.js'),
  `id=>{
   model.id=id
   model.draft={q1:0}
   model.i=qlist().findIndex(q=>q.id==='q15')
   return {prompt:qs().text,review:qlist()[model.i].options[0],skipped:!qlist().some(q=>q.id==='q2')}
  }`].join('\n;\n'),{questions:catalog,document:{querySelector:()=>null},ui:{lang:'en'},location:{hash:''}})
 for(const id of ['A','B','A']){
  const {prompt,review,skipped}=run(id)
  assert.equal(prompt,get('q15',id==='A'?'M':'F').text)
  assert.match(review,id==='A'?/She works/:/I work/)
  assert.ok(skipped)
 }
})

test('private pilot uses the registered gender on both the question and review, in each language',()=>{
 const run=vm.runInNewContext(read('pilot.js').replace('/* PILOT_MODULES */',source)+`
 ;(gender,language)=>{
  auth={member:{gender}}
  lang=language
  answers={q1:{value:0},q15:{value:0}}
  qi=relevant().findIndex(q=>q.id==='q15')
  let html
  shell=content=>{html=content}
  question()
  const card=html
  review()
  return {card,review:html}
 }`,{
  __QUESTIONS__:catalog,URLSearchParams,location:{hash:'#ar'},
  document:{querySelector:()=>({focus(){}}),addEventListener(){}},
  window:{addEventListener(){}},setInterval(){},stopAudio(){},
  fetch:()=>new Promise(()=>{}) // the test provides the participant instead of contacting /me
 })
 for(const gender of ['M','F'])for(const language of ['en','ar']){
  const {card,review}=run(gender,language)
  const q=get('q15',gender,false)
  for(const html of [card,review]){
   assert.ok(html.includes(language==='ar'?q.ar:q.text))
   assert.ok(html.includes(language==='ar'?q.optionsAr[0]:q.options[0]))
  }
  assert.doesNotMatch(review,/Select all|أختار كلّ|أختار ثلاثة/)
 }
})
