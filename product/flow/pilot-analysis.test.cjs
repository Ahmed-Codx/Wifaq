const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {runInNewContext}=require('node:vm')
const qs=require('./questions.json')
const [guide,train,interpret]=runInNewContext(['guide','analysis'].map(n=>fs.readFileSync(require.resolve('./pilot-'+n+'.js'),'utf8')).join('\n')+'\n;[adviserGuide,sessionModel,compareInterpretations]')
const members=[0,1].map(value=>({submitted:true,answers:Object.fromEntries(qs.map(q=>[q.id,{value}]))}))
const en=guide(qs,members,'en')
const model=train(qs,en,guide(qs,members,'ar'))
test('bilingual live topic retrieval and comparison of the same question',()=>{
 for(const [text,id] of [['we should have a small wedding','q20'],['زيارة الأهل','q25'],['family expectations','q24'],['Where should we live','q13'],['دفتر ميزانية البيت','q18']]){
  assert.equal(model.rank(text)[0]?.[0],id,text)
 }
 const pair=(a,b)=>[a,b].map(custom=>({value:'custom',custom}))
 const kind=(id,a,b)=>interpret(en.find(r=>r.id===id),pair(a,b),model,qs,'en').kind
 assert.equal(kind('q19','Put money aside first','Save first'),'agree')
 assert.equal(kind('q34','talk immediately','calm down first'),'minor')
 assert.equal(kind('q25','كل يوم','مرة في الأسبوع'),'differ')
 assert.equal(kind('q20','A small wedding','A big wedding'),'differ')
 assert.equal(kind('q20','I do not want a small wedding','A small wedding'),'clarify')
 assert.equal(kind('q20','Open','Open'),'clarify')
 assert.equal(kind('q25','لا أحب زيارة الأهل كل يوم','كل يوم'),'clarify')
 assert.equal(kind('q25','I have no idea','every day'),'clarify')
 assert.equal(kind('q25','every day','once a week?'),'clarify')
})
test('sensitive topics are never indexed, arbitrary input falls back to clarification',()=>{
 for(const q of qs.filter(q=>q.scoring==='private'||q.section==='health')){
  assert.equal(model.predict(q.options[0],q.id),null)
  assert.ok(model.rank(q.text).every(([id])=>id!==q.id))
 }
 assert.equal(model.predict('zqxv', 'q20'),null)
})
