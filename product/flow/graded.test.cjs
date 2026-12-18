const {test}=require('node:test')
const assert=require('node:assert/strict')
const catalog=require('./questions.json')
const {chemistryItemScore,chemistrySummary}=require('./pilot-guide.js')

const question=id=>catalog.find(q=>q.id===id)
const answer=value=>({value})
const mark=(id,a,b)=>chemistryItemScore(question(id),answer(a),answer(b))
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,`${actual} should equal ${expected}`)
const pair=(answersA,answersB)=>[answersA,answersB].map(answers=>({
 name:'CONFIDENTIAL_NAME',submitted:true,
 answers:Object.fromEntries(Object.entries(answers).map(([id,value])=>[id,typeof value==='object'?value:answer(value)]))
}))

test('existing matrix scores award partial credit rather than treating all different answers as zero',()=>{
 assert.equal(mark('q34',0,0),100)
 assert.equal(mark('q34',0,1),60)
 assert.equal(mark('q34',1,0),60)
 assert.equal(mark('q34',0,2),30)
 assert.equal(mark('q23',0,2),60)
 assert.equal(mark('q17',0,2),0)
})

test('ordered answer distances distinguish a nearby preference from the furthest preference',()=>{
 assert.equal(mark('q25',1,1),100)
 near(mark('q25',0,1),100*(1-1/3))
 near(mark('q25',0,2),100*(1-2/3))
 assert.equal(mark('q25',0,3),0)
 assert.ok(mark('q25',0,1)>mark('q25',0,2))
 // The open fourth answer is excluded from the concrete three-point scale.
 assert.equal(mark('q20',0,1),50)
 assert.equal(mark('q20',0,2),0)
 assert.equal(mark('q20',0,3),null)
 // Individual reading is a different dimension from shared-reading frequency.
 near(mark('q46',0,1),100*(1-1/3))
 assert.equal(mark('q46',0,3),0)
 assert.equal(mark('q46',0,4),null)
 assert.equal(mark('q46',4,4),100)
})

test('unknown, private and open responses never become a zero or an assumed agreement',()=>{
 for(const q of catalog.filter(q=>q.type==='P'||q.section==='health'||q.scoring==='private'||!['C','D'].includes(q.type))){
  assert.equal(chemistryItemScore(q,answer(0),answer(0)),null,q.id)
 }
 const open={q13:3,q14:3,q15:3,q16:3,q17:3,q18:2,q20:3,q21:3,q22:3,q28:2,q48:3}
 for(const [id,value] of Object.entries(open)){
  assert.equal(mark(id,value,0),null,id)
  assert.equal(mark(id,0,value),null,id)
  assert.equal(mark(id,value,value),null,id)
 }
 const q=question('q19')
 for(const unknown of [undefined,null,{},answer(-1),answer(99),answer(0.5),answer('0'),answer('private'),{value:'custom',custom:'CONFIDENTIAL_TEXT'}]){
  assert.equal(chemistryItemScore(q,unknown,answer(0)),null)
  assert.equal(chemistryItemScore(q,answer(0),unknown),null)
 }
 assert.equal(mark('q13',0,1),null,'Overlapping home preferences need clarification')
 assert.equal(mark('q35',0,1),null,'Different ways of showing care are not an ordered gap')
 assert.equal(mark('q31',0,2),null,'Geography and travel frequency cannot be subtracted')
 assert.equal(mark('q31',0,1),null,'Mixed travel dimensions need a reviewed rule')
 assert.equal(mark('q36',0,0),null,'One matching hobby must not inflate the percentage')
 assert.equal(mark('q36',0,1),null,'Different hobbies alone do not indicate disagreement')
})

test('every catalogue answer pair has symmetric scores within the 100-point scale',()=>{
 for(const q of catalog){
  for(let a=0;a<q.options.length;a++)for(let b=0;b<q.options.length;b++){
   const score=chemistryItemScore(q,answer(a),answer(b))
   assert.equal(score,chemistryItemScore(q,answer(b),answer(a)),`${q.id} ${a}/${b}`)
   assert.ok(score===null||Number.isFinite(score)&&score>=0&&score<=100,`${q.id} ${a}/${b}`)
  }
 }
})

test('overall chemistry is the equal average of graded marks with excluded answers outside the denominator',()=>{
 const members=pair(
  {q34:0,q25:0,q19:{value:'custom',custom:'CONFIDENTIAL_TEXT'},q37:0},
  {q34:1,q25:1,q19:2,q37:{value:'custom',custom:'CONFIDENTIAL_HEALTH'}}
 )
 const report=chemistrySummary(catalog,members)
 assert.equal(report.version,2)
 assert.equal(report.compared,2)
 assert.equal(report.overall,Math.round((60+100*(1-1/3))/2))
 assert.equal(report.minor.length,2)
 assert.equal(report.agree.length,0)
 assert.equal(report.differ.length,0)
 assert.ok(report.clarify.some(r=>r.id==='q19'))
 const rows=[...report.agree,...report.minor,...report.differ]
 assert.equal(rows.find(r=>r.id==='q34').score,60)
 near(rows.find(r=>r.id==='q25').score,100*(1-1/3))
 assert.ok(rows.every(r=>r.title&&r.titleAr))
 assert.ok(![...rows,...report.clarify].some(r=>r.id==='q37'))
 assert.doesNotMatch(JSON.stringify(report),/CONFIDENTIAL_NAME|CONFIDENTIAL_TEXT|CONFIDENTIAL_HEALTH|answers/)
 // A private answer must not change either the score or coverage.
 members[0].answers.q37={value:'custom',custom:'ANOTHER_PRIVATE_VALUE'}
 assert.deepEqual(chemistrySummary(catalog,members),report)
})

test('report groups separate identical choices, minor differences and larger differences without discarding partial marks',()=>{
 const members=pair({q34:0,q23:0,q20:0,q19:0},{q34:1,q23:2,q20:2,q19:0})
 const report=chemistrySummary(catalog,members)
 assert.equal(report.compared,4)
 assert.equal(report.overall,55)
 assert.equal(report.agree[0].id,'q19')
 assert.deepEqual(new Set(report.minor.map(r=>r.id)),new Set(['q34','q23']))
 assert.equal(report.differ[0].id,'q20')
 assert.equal(report.differ[0].score,0)
 assert.equal(report.minor[0].score,60)
})

test('the report waits for both submissions and reports no percentage when there are no scored choices',()=>{
 const members=pair({q19:{value:'custom',custom:'CONFIDENTIAL_TEXT'},q36:0},{q19:0,q36:0})
 let report=chemistrySummary(catalog,members)
 assert.equal(report.overall,null)
 assert.equal(report.compared,0)
 assert.equal(report.agree.length+report.minor.length+report.differ.length,0)
 members[0].submitted=false
 assert.equal(chemistrySummary(catalog,members),null)
 assert.equal(chemistrySummary(catalog,[members[1]]),null)
 assert.equal(chemistrySummary(catalog,null),null)
})
