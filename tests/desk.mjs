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

import {reviewFlags} from '../contents/committee.mjs'
for(const c of ['nongshim','cprt','ottogi','chrw']){
 const r=load(c),[bear,base,bull]=r.cases
 assert.equal(base.price,r.price)
 if(c==='cprt'){
  assert.equal(r.impliedMargin,null)
  assert(r.marginLimit.price<r.quote)
  assert(Math.abs(r.marginLimit.margin-base.margin-.1)<1e-8)
 }else{
 assert(Math.abs(r.impliedMargin.verifiedPrice-r.quote)<1e-6)
 assert.equal(Math.sign(r.impliedMargin.margin-base.margin),Math.sign(r.quote-r.price))
 }
 assert(Math.abs(r.bridge.reduce((x,y)=>x+y)-r.price)<1e-6)
 assert(bear.price<base.price&&base.price<bull.price)
 assert.equal(bear.w,r.w+.01)
 assert.equal(bull.w,r.w-.01)
 assert(bear.margin<base.margin&&base.margin<bull.margin)
 assert.deepEqual(reviewFlags(r,{due:'2027-01-02'},'2027-01-01'),[])
 assert(reviewFlags(r,{due:'2027-01-01'},'2027-01-01').length)
 assert(reviewFlags(r,{decision:'매수 검토'}).length)
 assert(reviewFlags(r,{base:{...r,sourceHash:'changed'}}).length)
 assert(reviewFlags({...r,cases:[null,base,bull]},{}).length)
}
console.log('Committee scenarios, per-share bridge and follow-up rules OK')
