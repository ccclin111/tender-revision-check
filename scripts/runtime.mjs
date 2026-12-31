import {fileURLToPath} from 'node:url'
import {mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync} from 'node:fs'
import {join, resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {spawn, spawnSync} from 'node:child_process'
import {createInterface} from 'node:readline'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
import {cards} from '../src/revision.mjs'

export const root = fileURLToPath(new URL('../', import.meta.url))
export const file = (...p) => join(root, ...p)
export const json = f => JSON.parse(readFileSync(f, 'utf8'))
export const sha = f => createHash('sha256').update(readFileSync(f)).digest('hex')
export const put = (path, x) => writeFileSync(path, typeof x === 'string' ? x : JSON.stringify(x, null, 2) + '\n')
export const kit = () => {
  const stage = mkdtempSync(join(tmpdir(), 'tender-check-'))
  const home = join(stage,'home')
  mkdirSync(home)
  const env = {HOME: home, USERPROFILE: home, GROK_HOME:join(home,'empty'),
    TMPDIR:stage, TEMP:stage, TMP:stage, TZ:'UTC', LANG:'en_US.UTF-8'}
  for (const key of ['SystemRoot','WINDIR']) if (process.env[key]) env[key] = process.env[key]
  const exe = name => file('node_modules','@knolo',name,'bin',
    name === 'cli' ? 'knolo.mjs' : 'knolo-' + name + '.mjs')
  const options = {cwd:stage, env, windowsHide:true}
  const invoke = (name, ...args) => {
    const r = spawnSync(process.execPath, [exe(name), ...args], {...options,
      encoding:'utf8',timeout:30000,maxBuffer:4e6})
    if (r.error || r.status !== 0) {
      throw new Error(name + ' ' + args[0] + ': ' + (r.error || r.stderr || r.stdout))
    }
    return r.stdout.trim()
  }
  const cli = (...args) => invoke('cli', ...args)
  const build = (pairs) => {
    const docs = join(home,'notices')
    mkdirSync(docs)
    for (const card of pairs.flatMap(cards)) put(join(docs,card.page+'.txt'), card.text)
    const box = join(home,'box'), config = join(home,'box.config.json')
    put(config, {output:box, grokHome:home, agents:['box'], agentId:'box',
      autoRebuild:false, scopes:{files:{roots:[docs]}, skills:{roots:[]},
        memory:{roots:[]},transcripts:{roots:[]}}})
    invoke('box','build','--config',config)
    const shared = join(stage,'public')
    mkdirSync(shared)
    invoke('box','export','--config',config,'--out',shared,'--license','Apache-2.0')
    const image = join(shared,'files.v5')
    assert(existsSync(image), 'box did not export files.v5')
    assert.equal(sha(image),sha(join(box,'files.v5')))
    const mount = json(join(box,'knolo-mcp.json')).mounts.find(x=>x.id==='files')
    assert(mount, 'files mount missing')
    assert.equal(mount.sha256, sha(image))
    return {image, policy:json(join(box,'policy.json')),
      pin:{sha256:mount.sha256,stateRoot:mount.stateRoot}, principal:mount.principal}
  }

  function serve(image, policyPath, pin, principal) {
    const config = join(home,'review.json')
    put(config,{agentId:'box',sessionId:'notice-review', auditDir:join(home,'audit'),
      mounts:[{id:'notices',path:resolve(image), ...pin,
        policyPath:resolve(policyPath),agents:['box'],principal}]})
    const p=spawn(process.execPath,[exe('mcp'),'--config',config], {...options,stdio:'pipe'})
    const lines=createInterface({input:p.stdout,crlfDelay:Infinity})
    const pending = new Map()
    let counter=0, logs='', done=false
    p.stderr.setEncoding('utf8').on('data',chunk=>{logs=(logs+chunk).slice(-1250)})
    const abort = err => {
      done=true
      for(const waiter of pending.values()) waiter.reject(err)
      pending.clear()
    }
    const exit = new Promise(resolve => p.once('close',code=>{
      abort(new Error('MCP closed ('+code+'): '+logs))
      resolve(code)
    }))
    p.on('error',abort)
    p.stdin.on('error',abort)
    lines.on('line', line=>{
      try {
        const message=JSON.parse(line)
        const waiter=pending.get(message.id)
        if(!waiter) return
        pending.delete(message.id)
        if(message.error) waiter.reject(new Error(JSON.stringify(message.error)))
        else waiter.resolve(message.result)
      } catch (e) { abort(e) }
    })
    function send(payload) { p.stdin.write(JSON.stringify({jsonrpc:'2.0',...payload})+'\n') }
    function rpc(method,params={}) {
      if(done) throw new Error('MCP unavailable: '+logs)
      const id=++counter
      return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>{pending.delete(id);reject(new Error('Timeout: '+method))},20000)
        pending.set(id,{resolve:x=>{clearTimeout(timer);resolve(x)},
          reject:e=>{clearTimeout(timer);reject(e)}})
        send({id,method,params})
      })
    }
    return {
      config,
      async ready() {
        const meta=await rpc('initialize',{protocolVersion:'2025-11-25',capabilities:{},
          clientInfo:{name:'tender-check',version:'1.0.0'}})
        assert.equal(meta.serverInfo.name,'knolo')
        send({method:'notifications/initialized'})
        const tools=(await rpc('tools/list')).tools.map(t=>t.name)
        for(const t of ['knolo_verify','knolo_search','knolo_get']) assert(tools.includes(t))
      },
      async call(name,args={}) {
        const r=await rpc('tools/call',{name,arguments:args})
        if(r.isError) throw new Error(r.content[0].text)
        return r.structuredContent || JSON.parse(r.content[0].text)
      },
      async close() {
        p.stdin.end()
        const timeout=setTimeout(()=>p.kill(),3000)
        await exit
        clearTimeout(timeout)
      }
    }
  }
  return {stage,build,serve,cli,close:()=>rmSync(stage,{recursive:true,force:true})}
}
