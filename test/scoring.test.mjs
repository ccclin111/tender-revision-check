import assert from 'node:assert/strict'
import test from 'node:test'
import {file,json} from '../scripts/runtime.mjs'
import {pairs} from '../src/revision.mjs'
import {fixtures,score} from '../src/scoring.mjs'

const set=fixtures(pairs(json(file('cases','notices.json'))),
  json(file('proof','manifest.json')).trials,json(file('cases','questions.json')))
const answers=set.map(x=>x.expected)

test('21 unique prompts exclude verdicts, reasons and queries',()=>{
  assert.equal(new Set(set.map(t=>t.prompt.id)).size,21)
  for(const {prompt} of set) {
    assert.deepEqual(Object.keys(prompt),['id','tender','claim','rules','evidence'])
    assert.equal(typeof prompt.claim,'string')
    for(const p of prompt.evidence) assert.equal(typeof p.text,'string')
  }
})
test('reference labels round-trip, including reversed page order',()=>{
  assert.equal(score(set,answers.map(x=>({...x,pages:x.pages.toReversed()}))).passed,21)
})
test('correct conclusion with one missing source fails',()=>{
  const wrong=structuredClone(answers)
  wrong[0].pages.pop()
  const r=score(set,wrong)
  assert.equal(r.passed,20)
  assert.equal(r.incorrectCitations,1)
  assert.equal(r.failures[0].issue,'citation set')
})
test('a confident guess on an empty retrieval is counted separately',()=>{
  const g=structuredClone(answers)
  g.at(-1).verdict='supported'
  assert.equal(score(set,g).unsupportedConclusions,1)
})
test('colliding, extra and malformed answers never inflate the score',()=>{
  assert.throws(()=>score(set,[...answers,answers[0]]))
  assert.throws(()=>score(set,[{...answers[0],id:'T00'}]))
  assert.throws(()=>score(set,[{...answers[0],pages:['a','a']}]))
  assert.throws(()=>score(set,[{...answers[0],verdict:'yes'}]))
  assert.equal(score(set,[]).missing,21)
  assert.equal(score(set,answers.slice(1)).passed,20)
})
