import {parse} from '../engine/input.mjs'
import {build,compare,draw,auditVersion} from '../engine/audit.mjs'
import {version} from '../engine/valuation.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const csv=fs.readFileSync('mapped.csv','utf8'),d=JSON.parse(fs.readFileSync('dictionary.json'))
const a=parse(csv,d),sample=draw(a.inputs),b=build(a,[],sample)
assert.equal(b.rules.length,91)
assert.equal(new Set(sample).size,5)
assert(b.rules[0].impact>0)
const saved={records:a.inputs,version,auditVersion,sample,issues:b.issues,decisions:Object.fromEntries([...b.rules,...b.issues,...b.samples].map(g=>[g.key,{status:'승인',memo:''}]))}
function load(text){return compare(saved,parse(text,d),d,version)}
assert.equal(Object.keys(load(csv).decisions).length,Object.keys(saved.decisions).length)
assert.throws(()=>compare({...saved,version:'bad'},a,d,version))
const modify=(y,m)=>csv.split('\n').map(l=>{
 const f=l.split(',')
 if(f[0]===y&&f[3]===m){f[5]='0.04';f[8]='4'}
 return f.join(',')
}).join('\n')
for(const [y,kind] of [['2021','실적'],['2026','가정']]){
 const {board,decisions}=load(modify(y,'gdp'))
 const g=board.rules.find(t=>t.metric==='gdp'&&t.kind===kind)
 assert.equal(g.state,'값·범위 변경')
 assert.equal(!!decisions[g.key],kind==='실적')
 assert(board.issues.find(t=>t.key==='row:'+y+' market.gdp').old)
 assert(!decisions['row:'+y+' market.gdp'])
}
const c=load(csv.replace('SIM/실적/market/2021/gdp','ALT/실적/market/2021/gdp'))
const changed=c.board.rules.find(t=>t.state==='규칙 변경')
assert(!c.decisions[changed.key])
assert(c.board.samples.every(t=>!c.decisions[t.key]))
console.log('Audit checks passed',b.rules.length,b.issues.length,b.samples.length)
const rev=modify('2021','gdp')
const revision=load(rev)
const snap={...saved,records:parse(rev,d).inputs,decisions:revision.decisions,issues:revision.board.issues.filter(g=>g.key.startsWith('row:'))}
const next=compare(snap,parse(rev.replace('SIM/실적/market/2022/gdp','ALT/실적/market/2022/gdp'),d),d,version)
assert(next.board.issues.find(t=>t.key==='row:2021 market.gdp').old.fields[5]==='0.03')
assert(next.board.issues.some(t=>t.key==='row:2022 market.gdp'))
