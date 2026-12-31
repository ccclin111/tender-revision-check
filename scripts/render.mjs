import {readFileSync} from 'node:fs'
import {file,json,put,sha} from './runtime.mjs'
import {pairs,topics} from '../src/revision.mjs'
import {coverage} from '../src/coverage.mjs'
import assert from 'node:assert/strict'

const read=p=>readFileSync(file('viewer',p),'utf8')
const ref=json(file('proof','manifest.json'))
const cases=pairs(json(file('cases','notices.json')))
for(const pair of cases) {
  const id=pair.after.case
  pair.topic=topics[id]
  const trials={}
  for (const row of ref.trials) {
    if (!row.name.startsWith(id) && !['both-projects','absent'].includes(row.name)) continue
    const mode=row.name.replace(id+'-','')
    const cite=json(file('proof',row.name+'.cite.json'))
    const verify=json(file('proof',row.name+'.verify.json'))
    assert(verify.ok && verify.byteSha256===ref.pin.sha256)
    assert.equal(cite.bundleSha256,'sha256-'+sha(file('proof',row.name+'.bundle.json')))
    trials[mode]={query:row.q,pages:row.pages,id:verify.receiptId,cite:cite.bundleSha256,
      old:coverage(pair,row.pages,'oldDeadlineStillApplies'),
      download:coverage(pair,row.pages,'downloadAgain')}
  }
  assert.equal(Object.keys(trials).length,5)
  pair.trials=trials
}
const model=JSON.stringify({cases,pin:ref.pin}).replaceAll('<','\\u003c')
const html=read('page.html').replace('/*STYLE*/',()=>read('style.css'))
  .replace('/*MODEL*/',()=>model).replace('/*APP*/',()=>read('app.js'))
if (process.argv.includes('--check')) {
  assert(readFileSync(file('index.html'),'utf8')===html,'Regenerate index.html from the checked evidence.')
} else put(file('index.html'),html)
