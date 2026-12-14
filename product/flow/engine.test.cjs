'use strict'
const {test} = require('node:test')
const assert = require('node:assert/strict')
require('./engine.js')
const M = globalThis.Matching
const all = require('./questions.json')
const original = all.filter(q => Number(q.id.slice(1)) <= 36)
const seed = () => M.seed(all)
const day = 86400000
const first = Date.UTC(2026,11,14)
const pair = (db,questions=all) => M.compare(questions,db.users.A,db.users.B)

test('brief ``8,14 • deterministic sample and exact 36-question acceptance case', () => {
  const db = seed()
  assert.equal(Object.keys(db.users).length,43)
  assert.deepEqual(db,seed())
  const r = pair(db,original)
  assert.equal(r.eligible,true)
  assert.deepEqual([r.sAB,r.sBA,r.mutual].map(n => n.toFixed(1)), ['74.2','71.5','72.8'])
  const expected = {home:.85,work:.625,money:.75,kids:.667,fam:.722,faith:.875,life:.722,pers:.55,int:.2}
  for (const [k,v] of Object.entries(expected)) assert.equal(+r.topics[k].toFixed(3),v)
  assert.deepEqual(r.agreements,['faith','home','money'])
  assert.deepEqual(r.discuss,['work','kids'])
  const {A,B} = M.seed(original).users
  assert.deepEqual(M.compare(all,A,B),r)
})

test('new lifestyle/values answers contribute, private answers and names never do', () => {
  const db = seed(), a = db.users.A
  const before = pair(db)
  a.name = 'Fictional'
  for (const q of all.filter(q => q.scoring === 'private')) a.answers[q.id] = {other:'PRIVATE'}
  assert.deepEqual(pair(db),before)
  a.answers.q45 = 0
  assert.ok(pair(db).topics.faith < before.topics.faith)
  a.answers.q13 = {other:'A custom housing plan'}
  const r = pair(db)
  assert.equal(r.topics.home,.75)
  assert.ok(r.flags.includes('q13'))
  assert.equal(JSON.stringify(r).includes('A custom'),false)
})

test('two-way eligibility, commitment, age, marriage, smoking, education, rotations and mobility', () => {
  for (const side of ['A','B']) {
    const db = seed(), x = db.users[side], y = db.users[side === 'A' ? 'B' : 'A']
    for (const edit of [{state:'waiting'},{gender:y.gender},{blocked:[y.id]},
                        {declined:[y.id]},{nationality:'foreign'},{age:17}]) {
      assert.equal(M.compare(all,{...x,...edit},y).eligible,false)
      assert.equal(M.compare(all,y,{...x,...edit}).eligible,false)
    }
    for (const [answer,criteria,key] of [
      [{},{q7:[5]},'q7'],
      [{q1:2,q2:0},{q8:2},'q8'],
      [{q1:1,q2:1},{q8:1},'q8'],
      [{q6:1},{q9:2},'q9'],
      [{q6:2},{q9:1},'q9'],
      [{q3:0},{q10:1},'q10'],
      [{q3:1},{q10:2},'q10'],
      [{q5:2},{q11:2},'q11']
    ]) {
      const a = {...x,answers:{...x.answers,...answer}}
      const b = {...y,answers:{...y.answers,...criteria}}
      assert.ok(M.compare(all,a,b).mismatches.includes(key))
      assert.equal(M.compare(all,b,a).eligible,false)
    }
    Object.assign(x.answers,{q1:1,q2:0,q5:2,q6:1})
    Object.assign(y.answers,{q8:1,q9:1,q11:1,q10:{other:'Flexible'}})
    assert.equal(pair(db).eligible,true)
    assert.deepEqual(pair(db).flags.sort(),['q10','q11'])
    x.emirate = 'Fujairah'
    x.answers.q12 = 1
    y.answers.q12 = 2
    assert.equal(pair(db).eligible,false)
    y.emirate = 'Sharjah'
    assert.equal(pair(db).eligible,true)
    y.emirate = 'Abu Dhabi'
    y.answers.q12 = 0
    assert.equal(pair(db).eligible,true)
  }
})

test('topic dealbreakers set by either person and the unrounded 70-point floor', () => {
  for (const side of ['A','B']) {
    const db = seed()
    db.users[side].priorities = {int:'dealbreaker'}
    assert.equal(pair(db).eligible,false)
    assert.deepEqual(pair(db).mismatches,['int'])
    db.users[side].priorities = {}
    for (const p of [db.users.A,db.users.B]) p.priorities = {}
    for (const q of original.filter(q => q.topic)) db.users.A.answers[q.id] = {other:'custom'}
    assert.equal(pair(db,original).mutual,50)
    assert.equal(pair(db,original).eligible,false)
  }
})

test('five ranked matches, two refreshes per week, save ten, 90-day visibility and exposure cap', () => {
  const db = seed(), u = db.users.A
  const initial = M.set(db,all,'A',false,first)
  const second = M.set(db,all,'A',true,first)
  const third = M.set(db,all,'A',true,first)
  assert.equal(new Set([...initial,...second,...third]).size,15)
  for (const group of [initial,second,third]) {
    const scores = group.map(k => M.compare(all,u,db.users[k]).mutual)
    assert.ok(scores.every((s,i) => s>=70 && (!i || s<=scores[i-1])))
  }
  assert.throws(() => M.set(db,all,'A',true,first),/refresh/)
  const next = M.set(db,all,'A',false,first+7*day)
  assert.equal(u.refreshes,0)
  assert.ok(next.every(k => ![...initial,...second,...third].includes(k)))
  for (const k of next) assert.ok(M.save(db,'A',k))
  for (const k of M.set(db,all,'A',true,first+7*day)) assert.ok(M.save(db,'A',k))
  const final = M.set(db,all,'A',true,first+7*day)
  const fresh = final.find(k => !u.saved.includes(k))
  assert.ok(fresh)
  assert.throws(() => M.save(db,'A',fresh),/limit/)
  assert.equal(u.saved.length,10)
  assert.equal(M.save(db,'A',next[0]),false)
  const limited = seed()
  limited.autoFill = false
  for (let n=1; n<=10; n++) limited.users['M'+String(n).padStart(2,'0')].current = ['B']
  assert.equal(M.set(limited,all,'A',false,first).includes('B'),false)
  limited.users.M01.current = []
  assert.ok(M.set(limited,all,'A',false,first).includes('B'))
  assert.ok(!M.set(limited,all,'A',false,first+89*day).includes('B'))
  assert.ok(M.set(limited,all,'A',false,first+96*day).includes('B'))
})

test('first-option journey can see three full sets even with a narrow age preference', () => {
  const db = seed(), u = db.users.B
  for (const q of all) u.answers[q.id] = q.multi_select ? [0] : 0
  u.priorities = {}
  for (const refresh of [false,true,true]) {
    const ids = M.set(db,all,'B',refresh,first)
    assert.equal(ids.length,5)
    for (const k of ids) assert.ok(M.compare(all,u,db.users[k]).eligible)
  }
})

test('selection removes both from sets, only the recipient can respond, exact five-day expiry', () => {
  const db = seed(), {A,B,M01,F01} = db.users
  M01.current = ['B']
  F01.current = ['A']
  M.set(db,all,'A',false,first)
  const s = M.select(db,all,'A','B',false,first)
  assert.equal(s.expiresAt,first+5*day)
  assert.deepEqual([A.state,B.state],['waiting','deciding'])
  for (const u of [A,B,M01,F01]) assert.equal(u.current.length,0)
  assert.throws(() => M.respond(db,'A',true,first),/expired/)
  assert.throws(() => M.select(db,all,'A','F01',true,first),/unavailable/)
  M.tick(db,s.expiresAt-1)
  assert.equal(A.state,'waiting')
  assert.throws(() => M.respond(db,'B',true,s.expiresAt),/expired/)
  assert.deepEqual([A.state,B.state,s.status],['available','available','expired'])
})

test('known route bypasses ranking, keeps filter notes and protects previous declines', () => {
  const db = seed()
  db.users.A.answers.q7 = [5]
  assert.deepEqual(pair(db).mismatches,['q7'])
  assert.throws(() => M.select(db,all,'A','B',false,first),/unavailable/)
  M.select(db,all,'A','B',true,first)
  assert.equal(M.respond(db,'B',false,first),null)
  assert.equal(db.users.A.state,'available')
  assert.throws(() => M.select(db,all,'B','A',true,first),/unavailable/)
})

test('case locks, private stop, seven-day cooldown, three cases in 90 days require review', () => {
  const db = seed(), {A} = db.users
  let now = first
  for (const k of ['B','F01','F02']) {
    const partner = db.users[k]
    M.select(db,all,'A',k,true,now)
    const c = M.respond(db,k,true,now)
    assert.deepEqual([A.state,partner.state,c.stage],['case','case','conversation'])
    assert.equal(A.caseId,c.id)
    M.stop(db,k,'timing',now)
    assert.equal(c.reasonCode,'timing')
    assert.equal(A.reasonCode,undefined)
    now += 7*day
    M.tick(db,now-1)
    assert.deepEqual([A.state,partner.state],['cooling','cooling'])
    M.tick(db,now)
    assert.deepEqual([A.state,partner.state],['available','available'])
  }
  assert.throws(() => M.select(db,all,'A','F03',true,now),/review/)
  M.review(db,'A')
  M.select(db,all,'A','F03',true,now)
  const c = M.respond(db,'F03',true,now)
  c.khutbaAt = now
  assert.throws(() => M.stop(db,'A','timing',now),/locked/)
})
