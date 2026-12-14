/* Fictional, in-tab matching sandbox. All timestamps are UTC epoch milliseconds. */
globalThis.Matching = (() => {
  'use strict'
  const day = 86400000
  const base = {home:3, work:3, kids:3, faith:3, money:2, fam:2, life:1, pers:1, int:0.5}
  const multiplier = {dealbreaker:3, important:2, normal:1, flexible:0.5}
  const emirates = ['Abu Dhabi','Dubai','Sharjah','Ajman','Umm Al Quwain','Ras Al Khaimah','Fujairah']
  const neighbours = [[0,1],[1,2],[2,3],[2,4],[2,5],[2,6],[3,4],[4,5],[5,6]]
  const ageBand = age => [22,26,30,35,40,Infinity].findIndex(x => age <= x)
  const other = x => typeof x?.other === 'string'
  const weight = (p,t) => base[t] * (multiplier[p.priorities?.[t]] ?? 1)
  const sum = list => list.reduce((a,b) => a+b, 0)
  const error = code => { throw new Error(code) }

  function canPair(a,b) {
    return a && b && a.id !== b.id && a.gender !== b.gender && [a,b].every(p =>
      p.role !== 'specialist' && p.state === 'available' && p.nationality === 'AE' && p.age >= 18 &&
      !p.blocked?.includes(p === a ? b.id : a.id) && !p.declined?.includes(p === a ? b.id : a.id))
  }

  function score(q,x,y) {
    if (other(x) || other(y)) return 0.5
    if (q.scoring === 'overlap') {
      const union = new Set([...x,...y])
      return union.size ? new Set(x.filter(i => y.includes(i))).size / union.size : 0
    }
    if (x === y) return 1
    if (x === q.open_option_index || y === q.open_option_index) return 0.75
    if (q.scoring === 'ordinal') {
      const n = q.options.length - Number(q.open_option_index != null)
      return 1 - Math.abs(x-y) / (n-1)
    }
    return q.matrix[Math.min(x,y)+'-'+Math.max(x,y)]
  }

  // Calculate the brief even for a committed case. Only 'eligible' can admit a recommendation.
  function compare(questions,a,b) {
    const mismatches = new Set(), flags = new Set(), groups = {}
    function check(subject,viewer) {
      const x = subject.answers, y = viewer.answers
      if (!other(y.q7) && !y.q7?.includes(ageBand(subject.age))) mismatches.add('q7')
      if (x.q1 > 0 && (y.q8 === 2 || (y.q8 === 1 && x.q2 > 0))) mismatches.add('q8')
      if ((x.q6 === 1 && y.q9 === 2) || (x.q6 === 2 && y.q9 > 0)) mismatches.add('q9')
      if (x.q3 < y.q10) mismatches.add('q10')
      if ([2,3].includes(x.q5)) {
        if (y.q11 === 2) mismatches.add('q11')
        if (y.q11 === 1) flags.add('q11')
      }
    }
    check(a,b)
    check(b,a)
    const near = neighbours.some(pair => [a,b].every(p => pair.includes(emirates.indexOf(p.emirate))))
    const canMove = x => other(x.q12) || x.q12 === 0 || (x.q12 === 1 && near)
    if (a.emirate !== b.emirate && !canMove(a.answers) && !canMove(b.answers)) mismatches.add('q12')
    for (const q of questions) {
      if (q.scoring === 'private' || q.type === 'P') continue
      const x = a.answers[q.id], y = b.answers[q.id]
      if (other(x) || other(y)) flags.add(q.id)
      if (!base[q.topic] || x == null || y == null) continue
      groups[q.topic] ??= []
      groups[q.topic].push(score(q,x,y))
    }
    const keys = Object.keys(base).filter(t => groups[t])
    const topics = {}
    for (const t of keys) {
      topics[t] = sum(groups[t]) / groups[t].length
      if (topics[t] < 0.5 && [a,b].some(p => p.priorities?.[t] === 'dealbreaker')) mismatches.add(t)
    }
    const directional = p => keys.length
      ? 100 * sum(keys.map(t => weight(p,t)*topics[t])) / sum(keys.map(t => weight(p,t))) : 0
    const sAB = directional(a), sBA = directional(b)
    const mutual = sAB + sBA ? 2*sAB*sBA / (sAB+sBA) : 0
    const ranked = by => keys.filter(t => t !== 'int').sort((x,y) => by(y)-by(x))
    const importance = t => weight(a,t) + weight(b,t)
    const agreements = ranked(importance).filter(t => topics[t] >= 0.75).slice(0,3)
    const discuss = ranked(t => importance(t)*(1-topics[t])).slice(0,2)
    const eligible = !!canPair(a,b) && !mismatches.size && mutual >= 70
    return {topics,sAB,sBA,mutual,agreements,discuss,eligible,
      flags:[...new Set([...flags,...mismatches])], mismatches:[...mismatches]}
  }

  function rng(seed) {
    let n = seed
    return count => Math.floor(((n = (Math.imul(n,1664525)+1013904223) >>> 0) / 4294967296)*count)
  }

  function person(id,gender,age,emirate,answers,priorities={},familyRep=true) {
    return {id,gender,age,emirate,nationality:'AE',role:'user',state:'available',sample:true,
      familyRep, answers,priorities, saved:[],seen:{},current:[],refreshes:0,weekStart:null,
      blocked:[],declined:[],stops:[],reviewRequired:false,selectionId:null,caseId:null,coolingUntil:null}
  }

  function fictional(questions,id,gender,age,emirate,draw,reserve=false) {
    const answers = {}, priorities = {}
    const tendency = reserve ? draw(9) : null
    for (const q of questions) {
      if (q.id === 'q7') answers.q7 = [0,1,2,3,4,5].filter(i => reserve || i===2 || draw(3))
      else if (q.id === 'q36') {
        const choices = q.options.map((_,i) => i)
        answers.q36 = Array.from({length:3}, () => choices.splice(draw(choices.length),1)[0])
      } else if (reserve && q.topic && tendency < 3 && draw(3)) answers[q.id] = Math.min(tendency,q.options.length-1)
      else if (q.open_option_index != null && !draw(4)) answers[q.id] = q.open_option_index
      else answers[q.id] = draw(q.options.length)
    }
    if (reserve) {
      // A larger pool of open-to-relocation samples for small age or location cohorts.
      // This generator never receives a participant's answers, priorities or name.
      Object.assign(answers, {q1:draw(5) ? 0 : draw(3), q3:2+draw(2), q5:[0,1,4][draw(3)],
        q6:draw(4) ? 0 : draw(3), q8:0, q9:0, q10:0, q11:0, q12:0})
    }
    if (age < 22) {
      answers.q1 = 0
      answers.q3 = Math.min(answers.q3,age < 20 ? 0 : 2)
    }
    if (answers.q1 === 0) delete answers.q2
    if (answers.q4 === 6) answers.q5 = 5
    else if (answers.q5 === 5) answers.q5 = 0
    priorities[Object.keys(base)[draw(9)]] = 'important'
    priorities[Object.keys(base)[draw(9)]] = 'flexible'
    return person(id,gender,age,emirate,answers,priorities,!!draw(2))
  }

  function seed(questions) {
    const extras = Object.fromEntries(questions.filter(q => q.sample != null).map(q => [q.id,q.sample]))
    const users = {
      A:person('A','M',29,emirates[0],{...extras,q1:0,q3:2,q4:0,q5:0,q6:0,q7:[1,2],q8:0,q9:2,q10:2,q11:0,q12:1,
        q13:0,q14:1,q15:3,q16:2,q17:1,q18:1,q19:1,q20:0,q21:1,q22:0,q23:3,q24:1,q25:2,q26:0,q27:1,
        q28:1,q29:1,q30:1,q31:1,q32:2,q33:1,q34:1,q35:1,q36:[5,0,11]},
        {faith:'dealbreaker',kids:'important',work:'important',int:'flexible'}),
      B:person('B','F',26,emirates[0],{...extras,q1:0,q3:2,q4:1,q5:0,q6:0,q7:[2,3],q8:2,q9:2,q10:2,q11:1,q12:2,
        q13:1,q14:1,q15:0,q16:1,q17:0,q18:1,q19:1,q20:1,q21:1,q22:1,q23:0,q24:1,q25:1,q26:1,q27:1,
        q28:1,q29:0,q30:1,q31:0,q32:1,q33:1,q34:0,q35:0,q36:[1,8,5]},
        {work:'dealbreaker',home:'important'}),
      advisor:{id:'advisor',role:'specialist',sample:true}
    }
    const draw = rng(238919)
    for (const gender of ['M','F']) for (let i=1; i<=20; i++) {
      const id = gender+String(i).padStart(2,'0')
      users[id] = fictional(questions,id,gender,22+draw(17),emirates[i%7],draw)
    }
    return {users,cases:{},selections:{},autoFill:true,draws:0}
  }

  function release(u) {
    Object.assign(u,{state:'available',selectionId:null,caseId:null,coolingUntil:null})
  }
  function tick(db,now=Date.now()) {
    for (const s of Object.values(db.selections)) {
      if (s.status !== 'pending' || now < s.expiresAt) continue
      s.status = 'expired'
      release(db.users[s.from])
      release(db.users[s.to])
    }
    for (const u of Object.values(db.users)) {
      if (u.role === 'specialist') continue
      if (u.state === 'cooling' && now >= u.coolingUntil) release(u)
      if (u.weekStart != null && now >= u.weekStart+7*day) {
        u.current = []
        u.refreshes = 0
        u.weekStart = null
      }
      u.stops = u.stops.filter(date => now-date < 90*day)
    }
  }
  function invalidate(db,id) {
    db.users[id].current = []
    for (const u of Object.values(db.users)) {
      if (u.current?.includes(id)) u.current = u.current.filter(k => k !== id)
    }
  }
  function set(db,questions,id,refresh=false,now=Date.now()) {
    tick(db,now)
    const u = db.users[id]
    if (u.state !== 'available') return []
    if (refresh && u.refreshes >= 2) error('refresh')
    u.weekStart ??= now
    const people = Object.values(db.users)
    const active = refresh ? [] : u.current
    const exposure = {}
    for (const p of people) {
      if (p !== u) for (const k of p.current || []) exposure[k] = (exposure[k] || 0)+1
    }
    const ranked = []
    function consider(p) {
      if (!canPair(u,p) || exposure[p.id] >= 10) return
      const visible = active.includes(p.id)
      if (!visible && now-u.seen[p.id] < 90*day && !u.saved.includes(p.id)) return
      if (refresh && (u.current.includes(p.id) || u.saved.includes(p.id))) return
      const result = compare(questions,u,p)
      if (result.eligible) ranked.push({id:p.id,score:result.mutual,visible})
    }
    for (const p of people) consider(p)
    // Only fictional demos replenish a thin cohort. Each draw must pass every filter.
    if (db.autoFill && ranked.length < 5) {
      const gender = u.gender === 'M' ? 'F' : 'M'
      const draw = rng(412071 + db.draws*70637)
      for (let i=0; i<1800 && ranked.length<5; i++) {
        const age = [18,23,27,31,36,41][i%6] + draw([5,4,4,5,5,6][i%6])
        const p = fictional(questions,'R'+(++db.draws),gender,age,emirates[draw(7)],draw,true)
        const count = ranked.length
        consider(p)
        if (ranked.length > count) db.users[p.id] = {...p,generated:true}
      }
    }
    // Preserve the current set during the week, then order the highest five by score.
    u.current = ranked.sort((a,b) => b.visible-a.visible || b.score-a.score).slice(0,5)
      .sort((a,b) => b.score-a.score).map(x => x.id)
    if (refresh) u.refreshes++
    for (const k of u.current) u.seen[k] = now
    return [...u.current]
  }
  function save(db,id,otherId) {
    const u = db.users[id]
    if (u.state !== 'available') error('locked')
    if (u.saved.includes(otherId)) {
      u.saved = u.saved.filter(k => k !== otherId)
      return false
    }
    if (!u.current.includes(otherId)) error('unavailable')
    if (u.saved.length >= 10) error('limit')
    u.saved.push(otherId)
    return true
  }

  function select(db,questions,id,otherId,known=false,now=Date.now()) {
    tick(db,now)
    const a = db.users[id], b = db.users[otherId]
    if (!canPair(a,b)) error('unavailable')
    if (a.reviewRequired || b.reviewRequired) error('review')
    // A named introduction skips automated ranking, never a hard identity or state guard.
    if (!known && (!(a.current.includes(otherId) || a.saved.includes(otherId)) ||
                   !compare(questions,a,b).eligible)) error('unavailable')
    const sid = 'S'+(Object.keys(db.selections).length+1)
    const entry = {id:sid,from:id,to:otherId,known,status:'pending',createdAt:now,expiresAt:now+5*day}
    db.selections[sid] = entry
    for (const p of [a,b]) {
      invalidate(db,p.id)
      p.selectionId = sid
      p.state = p === a ? 'waiting' : 'deciding'
    }
    return entry
  }

  function respond(db,id,accept,now=Date.now()) {
    tick(db,now)
    const b = db.users[id], s = db.selections[b.selectionId]
    if (!s || s.to !== id || s.status !== 'pending') error('expired')
    const a = db.users[s.from]
    s.status = accept ? 'accepted' : 'declined'
    s.repliedAt = now
    if (!accept) {
      a.declined.push(b.id)
      b.declined.push(a.id)
      release(a)
      release(b)
      return null
    }
    const cid = 'C'+(Object.keys(db.cases).length+1)
    const c = {id:cid,a:a.id,b:b.id,known:s.known,specialistId:'advisor',stage:'conversation',createdAt:now}
    db.cases[cid] = c
    for (const p of [a,b]) Object.assign(p,{state:'case',selectionId:null,caseId:cid})
    return c
  }

  function stop(db,id,reason,now=Date.now()) {
    tick(db,now)
    const c = db.cases[db.users[id].caseId]
    if (!c || c.stage === 'closed' || c.khutbaAt != null) error('locked')
    Object.assign(c,{stage:'closed',reasonCode:reason,closedAt:now})
    for (const k of [c.a,c.b]) {
      const p = db.users[k]
      Object.assign(p,{state:'cooling',coolingUntil:now+7*day,caseId:null})
      p.stops.push(now)
      if (p.stops.length >= 3) p.reviewRequired = true
      p.declined.push(k === c.a ? c.b : c.a)
    }
    return c
  }

  function review(db,id) {
    db.users[id].reviewRequired = false
  }

  return {emirates,base,neighbours,seed,compare,set,save,select,respond,tick,invalidate,stop,review}
})()
