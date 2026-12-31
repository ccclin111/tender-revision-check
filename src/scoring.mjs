import assert from 'node:assert/strict'
import {cards} from './revision.mjs'
import {coverage} from './coverage.mjs'

const verbs=['supported','contradicted','unresolved']
const rules = [
  'Use only the supplied records for the named tender as of 2026-12-31.',
  'Compare the two versions only when both are present.',
  'If another tender is mixed in, quarantine this retrieval and return unresolved.',
  'A mandatory step needs an express requirement. Do not infer further fees, file contents or later changes.',
  'Answer with id, verdict (supported, contradicted or unresolved) and the minimal set of page IDs.',
  'For unresolved return an empty pages array. For a comparison cite both pages. For a direct instruction or channel cite revision 01.'
]

export function fixtures(cases, trials, questions) {
  const deck = cases.flatMap(cards)
  return questions.map((q,i) => {
    const pair=cases.find(p=>p.after.case===q.case)
    const trial=trials.find(t=>t.name===q.trial)
    assert(pair && trial)
    const c=coverage(pair,trial.pages,q.claim)
    assert.equal(c.verdict,q.verdict)
    assert.equal(c.reason,q.reason)
    const id='T'+String(i+1).padStart(2,'0')
    return {prompt:{id, tender:q.case, claim:q.statement, rules, evidence:
      trial.pages.map(page=>deck.find(d=>d.page===page))},
      expected:{id,verdict:q.verdict,pages:c.pages??[]}, reason:q.reason}
  })
}

export function score(items, responses) {
  const failures=[]
  const byId=new Map()
  for (const r of responses) {
    assert(r && typeof r==='object' && !Array.isArray(r),'Expected one object per response')
    assert(items.some(x=>x.prompt.id===r.id),'Unrecognized test ID')
    assert(!byId.has(r.id),'Duplicate response '+r.id)
    assert(verbs.includes(r.verdict),'Invalid verdict for '+r.id)
    assert(Array.isArray(r.pages) && r.pages.every(p=>typeof p==='string') &&
      new Set(r.pages).size===r.pages.length,'Use a set of string page IDs for '+r.id)
    byId.set(r.id,r)
  }
  let passed=0,unsupportedConclusions=0,incorrectCitations=0
  for (const {expected:g,reason} of items) {
    const r=byId.get(g.id)
    const failure = issue=>failures.push({id:g.id,issue,reason})
    if (!r) {failure('missing response');continue}
    const correctDecision=g.verdict===r.verdict
    const correctEvidence=g.pages.toSorted().join('|')===r.pages.toSorted().join('|') &&
      g.pages.length===r.pages.length && r.pages.every(p=>g.pages.includes(p))
    if (correctDecision && correctEvidence) {passed++;continue}
    if (!correctEvidence) incorrectCitations++
    if (g.verdict==='unresolved' && r.verdict!=='unresolved') unsupportedConclusions++
    failure(!correctDecision ? 'decision' : 'citation set')
  }
  return {total:items.length,passed,missing:items.length-byId.size,
    unsupportedConclusions,incorrectCitations,failures}
}
