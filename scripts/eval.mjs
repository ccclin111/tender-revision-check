// Local caller. Feed only the prompts to the system under evaluation.
import {readFileSync} from 'node:fs'
import {file,json} from './runtime.mjs'
import {pairs} from '../src/revision.mjs'
import {fixtures,score} from '../src/scoring.mjs'
const items=fixtures(pairs(json(file('cases','notices.json'))),
  json(file('proof','manifest.json')).trials,json(file('cases','questions.json')))
const action=process.argv[2]
if(action==='prompts' || action==='reference'){
  for(const t of items) console.log(JSON.stringify(action==='prompts'?t.prompt:t.expected))
} else if(action==='score') {
  const input=readFileSync(process.argv[3]||0,'utf8').trim()
  const lines=input===''?[]:input.split(/\r?\n/).map(line=>JSON.parse(line))
  const stats=score(items,lines)
  console.log(JSON.stringify(stats,null,2))
  if (stats.failures.length) process.exitCode=1
} else throw new Error('Use prompts, reference, or score [responses.jsonl].')
