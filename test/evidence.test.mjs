import test from 'node:test'
import assert from 'node:assert/strict'
import {normalize, pairs, cards, compare, roc, assess} from '../src/revision.mjs'
import {coverage, drills} from '../src/coverage.mjs'
import {file, json, sha} from '../scripts/runtime.mjs'

const input=json(file('cases','notices.json'))
const checked=pairs(input)
const [same,moved]=checked
const proof=json(file('proof','manifest.json'))
const check=(key, mutate, pattern)=>{
  test(key,()=>{
    const pair=structuredClone(input.slice(0,2))
    mutate(...pair)
    assert.throws(()=>compare(pair),pattern)
  })
}

test('agency and notice dates are distinct from web posting dates',()=>{
  assert.deepEqual(checked.map(v=>[v.before.date,v.before.posted,v.after.date,v.after.posted]),[
    ['2026-12-15','2026-12-14','2026-12-28','2026-12-24'],
    ['2026-12-17','2026-12-16','2026-12-29','2026-12-28']])
})
test('calendar crosses a ROC year at UTC+08:00',()=>{
  assert.equal(roc('116/01/14 09:00','time'),'2027-01-14T09:00:00+08:00')
  assert.equal(roc('113/02/29'),'2024-02-29')
  for(const d of ['115/02/29','115/04/31','115/00/12','000/04/01','115/13/25','115/1/1'])
    assert.throws(()=>roc(d))
  for(const d of ['115/01/14 24:00','115/01/14 09:60','2027/01/19 09:00','115/01/19'])
    assert.throws(()=>roc(d,'time'))
})
test('both cases are the same agency, type and revision number, but no shared deadline rule',()=>{
  assert.equal(same.before.agency,moved.before.agency)
  assert.equal(same.after.revision,moved.after.revision)
  assert.equal(same.hours,0)
  assert.equal(moved.hours,48)
  assert.deepEqual(same.delta,{due:false,opening:false,budget:false,files:true})
  assert.deepEqual(moved.delta,{due:true,opening:true,budget:false,files:true})
  assert.equal(same.headlineWouldMiss,true)
  assert.equal(moved.headlineWouldMiss,false)
  assert.equal(same.after.budgetTWD,14940000)
  assert.equal(moved.after.budgetTWD,19870000)
  assert.equal(same.after.items.length,2)
  assert.equal(moved.after.items[0],'工作內容說明書')
  assert.deepEqual(checked,pairs([...input].reverse()))
})
test('the original date, remedy and revised event are never reconstructed by cross-pairing',()=>{
  assert.throws(()=>compare([input[0],input[3]]),/wrong tender/)
  assert.throws(()=>compare(input.slice(0,1)))
  assert.throws(()=>compare(input.slice(0,3)))
  assert.throws(()=>compare([input[0],input[0]]))
  assert.throws(()=>compare(input.slice(0,2),'2026-12-24'),/snapshot/)
  assert.throws(()=>compare(input.slice(0,2),'2026-12-32'),/snapshot/)
  assert.throws(()=>normalize({...input[0],budgetTWD:'14,940,000'}))
})
check('reject same ID at another agency',(a,b)=>b.agency='3.95.16',/wrong tender/)
check('reject a changed title for manual review',(a,b)=>b.title+='更新',/title/)
check('do not pair on web-post day',(a,b)=>b.originalDate='115/12/14',/original date/)
check('reject a gap in revisions',(a,b)=>b.revision='02',/revision/)
check('keep zero-padded revision id',(a,b)=>b.revision=1,/revision/)
check('reject duplicate source',(a,b)=>b.page=a.page,/duplicate/)
check('refuse to infer a missing flag',(a,b)=>delete b.filesChanged,/flag/)
check('request manual inspection for a file flag with no affected items',(a,b)=>b.items=[],/inconsistent/)
check('flag inconsistent document detail',(a,b)=>b.filesChanged=false,/inconsistent/)
check('reject a missing electronic filing field',(a,b)=>delete b.electronicSubmission,/delivery fields/)
check('different channels require a new review',(a,b)=>b.electronicSubmission=true,/channel/)
check('a missing download code is not a negative finding',(a,b)=>delete b.refresh,/download/)
check('reject reversed opening and deadline times',(a,b)=>b.opening='116/01/14 08:59',/time order/)
test('missing instructions stay unresolved, even when a document has changed',()=>{
  const pair=compare([input[0],{...input[1],refresh:'unstated',earlier:'unstated'}])
  for (const c of ['downloadAgain','mayCorrectEarlierMail']) assert.equal(assess(pair,c).verdict,'unresolved')
})
test('a synthetic change to the opening alone leaves the filing deadline alone',()=>{
  const v=compare([input[0],{...input[1],opening:'116/01/14 15:00',budgetTWD:14800000}])
  assert.equal(v.hours,0)
  assert.deepEqual(v.delta,{due:false,opening:true,budget:true,files:true})
  assert.equal(v.headlineWouldMiss,false)
})
test('the image pin, eight receipt bundles, page bindings and citations agree',()=>{
  assert.equal(sha(file('proof','notices.v5')),proof.pin.sha256)
  const lookup=new Map(proof.cards.map(c=>[c.objectId,c.page]))
  assert.deepEqual([...lookup.values()].sort(),checked.flatMap(cards).map(x=>x.page).sort())
  assert.equal(proof.trials.length,8)
  for(const q of drills(checked)){
    const trial=proof.trials.find(t=>t.name===q.name)
    const bundle=file('proof',q.name+'.bundle.json')
    const receipt=json(bundle).receipt
    assert.equal(receipt.query,q.q)
    assert.equal(trial.q,q.q)
    assert.equal(receipt.hitCount,q.pages.length)
    assert.equal(receipt.stateRoot,proof.pin.stateRoot)
    assert.deepEqual(receipt.queryResult.hits.map(h=>lookup.get(h.objectId)),trial.pages)
    assert.deepEqual(trial.pages.toSorted(),q.pages.toSorted())
    assert.equal(json(file('proof',q.name+'.cite.json')).bundleSha256,'sha256-'+sha(bundle))
  }
})
for (const testCase of json(file('cases','questions.json'))) {
  test(testCase.case+' · '+testCase.trial+' · '+testCase.statement,()=>{
    const p=checked.find(x=>x.after.case===testCase.case)
    const pages=proof.trials.find(t=>t.name===testCase.trial).pages
    for(const results of [pages,pages.toReversed()]) {
      const result=coverage(p,results,testCase.claim)
      assert.equal(result.verdict,testCase.verdict)
      assert.equal(result.reason,testCase.reason)
    }
  })
}
