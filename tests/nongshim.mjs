import assert from 'node:assert/strict'
import fs from 'node:fs'
import {prepare,analyze} from '../nongshim/model.mjs'
const src=JSON.parse(fs.readFileSync('nongshim/source.json'))
const years=prepare(src.entries)
const {v,x,cases,rows,w}=analyze(years)
const near=(a,b,t=1e-6)=>assert(Math.abs(a-b)<t,a+' vs '+b)
const val=(y,k)=>src.entries.find(e=>e[0]===y&&e[1]===k)[4]
for(let y=2021;y<=2025;y++){
 assert.equal(val(y,'profit'),val(y,'parent')+val(y,'nci'))
 assert.equal(val(y,'sales'),val(y,'cost')+val(y,'sga')+val(y,'ebit'))
 assert.equal(val(y,'assets'),val(y,'eq')+val(y,'liab'))
}
const alpha=JSON.parse(fs.readFileSync('review/004370/report.json'))
const flagged=alpha.checks.filter(c=>c.state==='검토')
assert.equal(flagged.length,13)
for(const c of flagged){
 const y=+c.year.slice(2),r=years[y-2016]
 if(c.keys.includes('bs.ppe_net')){
  assert.equal(c.values[0],c.values[1])
  assert(r.gross>r.net&&r.acc<0)
  near(r.net,r.gross+r.acc+r.grant,.00003)
 }else{
  near(c.values[0],r.parent,.5);near(c.values[1],r.profit,.5)
 }
}
for(const r of rows){
 near(r.ebit,r.kop+r.fop+r.elim)
 near(r.sales,r.foreign+r.korea)
 near(r.sales,r.ramen+r.snack+r.other+r.deduct,.02)
 near(r.fcff,r.ebit*(1-r.rate)+r.da-r.capex-r.lease-r.delta)
}
near(rows[4].sales,35143.15500097)
near(rows[4].ebit,1839.33032197)
near(x.debt,1766.37799394)
near(v.price,460600.05487,.001)
near(analyze(years,{depositRate:0}).v.price,v.price-100*years[9].deposit/x.shares)
assert(analyze(years,{growth:w}).v===null)
assert(cases[0].price<v.price&&v.price<cases[2].price)
const cash=v.flows.map(t=>t.fcff)
cash[cash.length-1]+=v.normalized/(w-x.growth)
near(cash.reduceRight((sum,f)=>(sum+f)/(1+w),0),v.ev)
console.log('13 reviews and valuation checks passed')

import {study} from '../nongshim/depth.mjs'
const deep=study(years,analyze(years))
for(const d of [deep.annual,deep.cycle,deep.forecast]){
 near(d.regions.reduce((s,r)=>s+r.size+r.margin,d.elimination),d.profit)
 near(d.products.reduce((s,n)=>s+n),d.sales,.04)
}
near(deep.annual.regions[1].profit,-256.67019733)
near(deep.transition.earnings+deep.transition.release,deep.transition.delta)
near(deep.calendar.at(-1).economic,rows[7].nopat-rows[6].capital*w)
near(deep.scenarios.at(-1).values[0].price,v.price)
for(const s of deep.scenarios){
 near(s.required.price,x.quote)
 near(s.safe.price*(1-x.hurdle),x.quote)
 assert(s.values.every(t=>t.adjusted<=t.price))
}
assert.equal(study(years,analyze(years,{fade:0})).transition,null)
assert.equal(study(years,analyze(years,{hurdle:.8})).scenarios[0].safe,null)
console.log('Nongshim operating bridge, capital charge and reverse margins OK')

import {mix} from '../nongshim/mix.mjs'
const matrix=mix(analyze(years))
assert.equal(matrix.length,9)
near(matrix[4].price,v.price)
assert.equal(Math.round(matrix[6].price),465382)
assert.equal(Math.round(matrix[2].price),463332)
for(const item of matrix){
 for(const [i,r] of item.path.entries()){
  near(r.korea+r.foreign,r.sales)
  near(r.kop+r.fop+r.elim,r.ebit)
  near(r.nopat-r.inv,r.fcff)
  near(r.kop,matrix[(item.k+1)*3].path[i].kop)
  near(r.fop,matrix[item.f+1].path[i].fop)
 }
}
for(const t of mix(analyze(years),{kg:0,fg:0,km:0,fm:0}))near(t.price,v.price)
console.log('Nine regional combinations, independent drivers and baseline OK')
