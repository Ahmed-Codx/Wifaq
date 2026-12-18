const {test} = require('node:test')
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {runInNewContext} = require('node:vm')
const catalog = require('./questions.json')
const guide = runInNewContext(readFileSync(require.resolve('./pilot-guide.js'),'utf8') + '\nadviserGuide')
const member = (value = 0) => ({
  name: 'PRIVATE_NAME', submitted: true,
  answers: Object.fromEntries(catalog.map(q => [q.id, {value}]))
})

test('comparable topics have localized, shareable questions independent of the pair', () => {
  const pair = [member(), member()]
  for (const lang of ['en','ar']) {
    const rows = guide(catalog, pair, lang)
    assert.equal(rows.length, catalog.length)
    for (const q of catalog) {
      const r = rows.find(r => r.id === q.id)
      assert.equal(r.question, lang === 'ar' ? q.ar : q.text)
      assert.ok(r.sectionLabel && r.title)
      if ((q.type === 'C' || q.type === 'D') && q.id!=='q36') {
        assert.equal(r.kind,'agree',q.id)
        assert.match(r.prompt,lang === 'ar' ? /\p{Script=Arabic}.*؟$/u : /[A-Za-z].*\?$/)
      } else {
        assert.equal(r.kind,q.type === 'P' ? 'private' : 'context')
        assert.equal(r.prompt,'')
      }
    }
  }
  pair[0].submitted = false
  assert.equal(guide(catalog, pair, 'ar').length, 0)
})

test('open choices, nonexclusive topics, opt-outs and custom text cannot manufacture disagreements', () => {
  const a = member(), b = member(1)
  b.answers.q20 = {value:3}
  a.answers.q17 = {value:3}
  a.answers.q34 = {value:'custom',custom:'PRIVATE_TEXT'}
  b.answers.q22 = {value:'custom',custom:'أفضل مناقشة هذا على انفراد مع المستشار.'}
  b.answers.q24 = {value:'custom',custom:'I prefer to discuss this privately with the adviser.'}
  delete a.answers.q33
  for (const pair of [[a,b],[b,a]]) {
    const rows = guide(catalog,pair,'en')
    const row = id => rows.find(r => r.id === id)
    for (const id of ['q20','q17','q34','q13']) assert.equal(row(id).kind,'clarify')
    for (const id of ['q22','q24','q37','q41','q44']) {
      assert.equal(row(id).kind,'private')
      assert.equal(row(id).prompt,'')
    }
    for (const id of ['q36','q33']) assert.equal(row(id).kind,'context')
    assert.equal(row('q19').kind,'differ')
    assert.doesNotMatch(JSON.stringify(rows), /PRIVATE_NAME|PRIVATE_TEXT/)
  }
})


test('chemistry is based on explicit comparable choices and contains no private records',()=>{
 const summarize=runInNewContext(readFileSync(require.resolve('./pilot-guide.js'),'utf8')+'\nchemistrySummary')
 const a=member(),b=member()
 let report=summarize(catalog,[a,b])
 const count=report.compared
 assert.ok(count>0)
 assert.equal(report.overall,100)
 b.answers.q24={value:1}
 report=summarize(catalog,[a,b])
 assert.equal(report.overall,Math.round(((count-1)*100+50)/count))
 assert.equal(report.differ.length,1)
 assert.equal(report.differ[0].id,'q24')
 a.answers.q19={value:'custom',custom:'PRIVATE_TEXT'}
 a.answers.q37={value:'custom',custom:'PRIVATE_HEALTH'}
 report=summarize(catalog,[a,b])
 assert.equal(report.compared,count-1)
 assert.equal(report.clarify.length,1)
 assert.ok(report.agree.every(r=>r.titleAr&&r.title))
 assert.doesNotMatch(JSON.stringify(report),/PRIVATE_NAME|PRIVATE_TEXT|PRIVATE_HEALTH|answers|custom/)
 assert.ok(![...report.agree,...report.differ,...report.clarify].some(r=>r.id==='q37'))
 b.submitted=false
 assert.equal(summarize(catalog,[a,b]),null)
 b.submitted=true
 for(const m of [a,b])m.answers=Object.fromEntries(catalog.map(q=>[q.id,{value:'custom',custom:'PRIVATE_TEXT'}]))
 report=summarize(catalog,[a,b])
 assert.equal(report.compared,0)
 assert.equal(report.overall,null)
})
