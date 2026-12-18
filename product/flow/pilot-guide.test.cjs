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
      if (q.type === 'C' || q.type === 'D') {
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
