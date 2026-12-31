import {join} from 'node:path'
import {copyFileSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {kit,json,put,file,sha} from './runtime.mjs'
import {pairs,cards,asOf} from '../src/revision.mjs'
import {drills,coverage} from '../src/coverage.mjs'

const command=process.argv[2]
assert(['build','replay','verify'].includes(command), 'Use build, verify or replay.')
const reference=file('proof')
const cases=pairs(json(file('cases','notices.json')))
const expectedCards=cases.flatMap(cards)
const plan=drills(cases)
const lab=kit()
const pathOf=(dir,base,suffix='')=>join(dir,base+suffix)
const read=(dir,f)=>json(join(dir,f))

function assertBundle(folder, entry, expected) {
  const path=pathOf(folder,entry.name,'.bundle.json')
  const raw=json(path)
  assert.equal(raw.version,'knolo-receipt-bundle-v1')
  assert.equal(raw.redacted.caller,true)
  assert.equal(Object.hasOwn(raw.receipt,'caller'),false)
  assert.equal(raw.receipt.query, entry.q)
  assert.equal(raw.receipt.hitCount,entry.pages.length)
  assert.equal(raw.receipt.queryResult.hits.length,entry.pages.length)
  assert.equal(raw.pack.byteSha256, expected.pin.sha256)
  assert.equal(raw.pack.stateRoot, expected.pin.stateRoot)
  assert.equal(raw.principal, 'box:reader')
  assert.deepEqual(raw.policy, read(folder, 'policy.json'))
  return raw
}

// Preserve CLI output verbatim and check every citation against its actual bundle.
function receipts(folder, entry, meta, save) {
  const path=pathOf(folder,entry.name,'.bundle.json')
  const pack=join(folder,'notices.v5')
  const bundle=assertBundle(folder,entry,meta)
  const result={}
  for (const cmd of ['verify','cite']) {
    const raw=lab.cli('receipt',cmd,path,'--pack',pack)
    const stdout=pathOf(folder,entry.name,'.'+cmd+'.json')
    if (save) put(stdout,raw+'\n')
    const item=JSON.parse(raw)
    assert.deepEqual(json(stdout),item,entry.name+' '+cmd+' output drifted')
    result[cmd]=item
  }
  const {verify,cite}=result
  assert(verify.ok && verify.redactedCaller)
  assert.equal(verify.decision,'allow')
  assert.equal(verify.integrity,'record-and-replay')
  assert.equal(verify.receiptId, bundle.receipt.receiptId)
  assert.equal(verify.byteSha256,meta.pin.sha256)
  assert.equal(verify.stateRoot,meta.pin.stateRoot)
  assert.equal(cite.bundleSha256,'sha256-'+sha(path))
  assert.deepEqual(cite.pack,bundle.pack)
  return bundle
}

function checkBindings(folder, meta) {
  const obj=new Map(meta.cards.map(c=>[c.objectId,c.page]))
  assert.equal(obj.size,expectedCards.length)
  for (const entry of plan) {
    const b=receipts(folder,entry,meta,false)
    const matched=b.receipt.queryResult.hits.map(hit=>obj.get(hit.objectId))
    assert.deepEqual(matched,[...meta.trials.find(t=>t.name===entry.name).pages])
    assert.deepEqual(matched.toSorted(),entry.pages.toSorted())
  }
}

async function capture(folder, built) {
  const {pin,policy,principal,image}=built
  assert.equal(principal,'box:reader')
  mkdirSync(folder,{recursive:true})
  const pack=join(folder,'notices.v5')
  copyFileSync(image,pack)
  put(join(folder,'policy.json'),policy)
  const server=lab.serve(pack,join(folder,'policy.json'),pin,principal)
  const objects = new Map()
  const trials=[]
  try {
    await server.ready()
    const verification=await server.call('knolo_verify')
    assert.equal(verification.results.length,1)
    const status=verification.results[0]
    assert.equal(status.valid,true)
    assert.equal(status.stateRoot,pin.stateRoot)
    assert.equal(status.byteSha256,pin.sha256)
    for(const entry of plan) {
      const res=await server.call('knolo_search',{query:entry.q,limit:8})
      assert.equal(res.receipts.length,1)
      const {receiptId}=res.receipts[0]
      const pages=[]
      for(const hit of res.hits) {
        assert.equal(hit.receiptId,receiptId)
        assert.equal(hit.match,'all')
        assert.equal(hit.stateRoot,pin.stateRoot)
        const {imageId,objectId,stateRoot}=hit
        const get=await server.call('knolo_get',{imageId,objectId,stateRoot})
        assert.equal(get.stateRoot,stateRoot)
        assert.equal(get.objectId,objectId)
        const card=expectedCards.find(c=>get.content.startsWith('source: notices/'+c.page+'.txt\n'))
        assert(card, 'unexpected source path')
        assert.equal(get.content.slice(get.content.indexOf('\n\n')+2).trimEnd(),card.text.trimEnd(),
          'pinned text differs from the selected evidence')
        assert(!objects.has(objectId) || objects.get(objectId)===card.page)
        objects.set(objectId,card.page)
        pages.push(card.page)
      }
      assert.deepEqual(pages.toSorted(),entry.pages.toSorted(),entry.name)
      const path=pathOf(folder,entry.name,'.bundle.json')
      lab.cli('receipt','export',receiptId,'--config',server.config,'--out',path,'--redact')
      const bundle=receipts(folder,entry,{pin},true)
      assert.deepEqual(bundle.receipt.queryResult.hits.map(h=>h.objectId),res.hits.map(h=>h.objectId))
      trials.push({name:entry.name,q:entry.q,pages})
    }
  } finally { await server.close() }
  assert.equal(objects.size,expectedCards.length)
  const meta={asOf,pin,principal,cards:[...objects.entries()].map(([objectId,page])=>({page,objectId})),trials}
  put(join(folder,'manifest.json'),meta)
  return meta
}

function negativeControls(folder) {
  // These are ordinary input mix-ups. An incorrectly paired image or receipt must not pass.
  const image=join(folder,'notices.v5')
  const first=pathOf(folder,plan[0].name,'.bundle.json')
  const changed=json(first)
  changed.receipt.hitCount++
  const bad=join(lab.stage,'wrong-count.json')
  put(bad,changed)
  assert.throws(()=>lab.cli('receipt','verify',bad,'--pack',image),/cli receipt/)
  const short=join(lab.stage,'incomplete.v5')
  writeFileSync(short,readFileSync(image).subarray(0,128))
  assert.throws(()=>lab.cli('receipt','verify',first,'--pack',short),/cli receipt/)
  const trials=read(folder,'manifest.json').trials
  const checks=read(file('cases'),'questions.json')
  for(const probe of checks) {
    const pair=cases.find(v=>v.after.case===probe.case)
    const trial=trials.find(v=>v.name===probe.trial)
    const answer=coverage(pair,trial.pages,probe.claim)
    assert.deepEqual([answer.verdict,answer.reason],[probe.verdict,probe.reason],probe.statement)
  }
  console.log('Checked '+checks.length+' answer expectations. Rejected wrong count and truncated image.')
}

try {
  if (command === 'verify') {
    const meta=read(reference,'manifest.json')
    assert.equal(sha(join(reference,'notices.v5')),meta.pin.sha256)
    checkBindings(reference,meta)
    negativeControls(reference)
    console.log('Verified '+plan.length+' exported receipts and citations against the shipped image.')
  } else {
    const out=command==='replay' ? join(lab.stage,'fresh') : file('build')
    assert(!existsSync(out), 'Build destination already exists. Choose a clean checkout.')
    const image=lab.build(cases)
    const meta=await capture(out,image)
    negativeControls(out)
    if(command==='replay') {
      assert.deepEqual(meta,read(reference,'manifest.json'),
        'Rebuilt content or result mapping differs from the pinned run.')
      for(const entry of plan) {
        const a=assertBundle(reference,entry,meta)
        const b=assertBundle(out,entry,meta)
        assert.deepEqual(a.receipt.queryResult,b.receipt.queryResult)
      }
      console.log('Fresh build, MCP reads, query plans, result roots and page sets match.')
    } else {
      console.log('New proof saved in build/. Review it before replacing the reference.')
    }
    console.log(JSON.stringify(meta.pin))
  }
} finally {lab.close()}
