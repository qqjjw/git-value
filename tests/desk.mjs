import {assess,logOf,errorsOf} from '../contents/review.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const load=c=>JSON.parse(fs.readFileSync('contents/'+c+'.json'))
for(const code of ['cprt','chrw','nongshim','ottogi']){
 const r=load(code)
 assert.equal(r.impacts.length,5)
 for(const t of r.impacts)assert(t.low<=r.price&&t.high>=r.price)
 assert.equal(r.impacts.find(t=>t.label.startsWith('WACC')).low,r.stress)
 assert.equal(assess(r,{base:r,margin:25},25).messages.length,0)
 assert(assess(r,{base:r,margin:25,rule:{metric:'fcf',limit:1e10}},25).messages[0].priority===0)
 const old={base:{...r,quote:1},margin:25}
 assert(assess(r,old,25).messages.some(m=>m.text.includes('이탈')))
 assert.equal(logOf(old).length,1)
 const next={actual:{year:r.actual.year+1,month:r.actual.month,sales:r.forecast[0][1]/1.1}}
 const log=[{base:r},{base:r}]
 assert(Math.abs(errorsOf(log,next)[0].error-.1)<1e-8)
 assert.equal(errorsOf(log,next).length,1)
 next.actual.month=1
 assert.equal(errorsOf(log,next).length,0)
}
const n=load('nongshim')
assert.equal(Math.round(n.impacts[0].low),332802)
assert(assess(n,{},0).switchers.includes(n.impacts[0]))
console.log('Decision signals, sensitivity range and matched-period errors OK')
