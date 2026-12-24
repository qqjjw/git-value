import fs from 'node:fs'
import assert from 'node:assert/strict'
import {parse} from '../engine/input.mjs'
import {analyze,value} from '../engine/valuation.mjs'
const csv=fs.readFileSync('mapped.csv','utf8'),dict=JSON.parse(fs.readFileSync('dictionary.json'))
const {data}=parse(csv,dict),r=analyze(data)
assert(Math.abs(analyze(data,{fade:0}).v.price-9936.75427568246)<1e-6)
assert(r.cases[0].price<r.v.price&&r.v.price<r.cases[2].price)
assert.equal(analyze(data,{growth:r.w}).v,null)
assert(analyze(data,{moat:0}).holds.length)
assert.equal(analyze(data,{quote:5000}).v.price,r.v.price)
for(const bad of [csv.trim()+'\n'+csv.split('\n')[1],csv.split('\n').slice(0,-2).join('\n'),csv.replace('0.03,',','),csv.replace('percent,3,','percent,4,')])assert.throws(()=>parse(bad,dict))
const bad=structuredClone(data);bad[0].product_1.asu=0;bad[0].segment_2.sga=1
assert(analyze(bad).holds.length)
console.log(r.v.price,r.holds,r.notes,r.cases.map(c=>c?.price))
assert(Math.abs(r.v.price-9199.922679242214)<1e-6)
assert.equal(r.v.flows.length,7)
assert.equal(analyze(data,{fade:7}).v.flows.length,10)
assert(value(r.rows,r.x,r.tax,r.w+.01).price<r.v.price)
assert(value(r.rows,r.x,r.tax,r.w,r.x.growth+.005).price>r.v.price)
assert.equal(r.rows[0].sales,1755)
assert.equal(r.rows[5].parts[1].rev,r.rows[5].parts[1].top)
assert.equal(r.rows[5].parts[0].rev,r.rows[5].parts[0].bottom)
assert.equal(r.rows[4].owner,337+r.rows[4].da-.61*r.rows[4].capex-4.6)
const implied=(1+r.reverse)/(1+r.w)
const ev=r.rows[4].fcff*(implied+implied**2+implied**3*(1+(1+r.x.growth)/(r.w-r.x.growth)))
assert(Math.abs((ev-510-40)*100/52-7800)<1e-6)
const changed=structuredClone(data);changed[5].market.industry=0
assert.equal(analyze(changed).rows[4].sales,r.rows[4].sales)
assert.notEqual(analyze(changed).v.price,r.v.price)
const reordered=csv.trim().split('\n')
assert.deepEqual(parse([reordered.shift(),...reordered.reverse()].join('\n'),dict).data,data)
assert.throws(()=>parse(csv.replace('2021,A','2021,E'),dict))
console.log('DCF regression checks passed')
