import assert from 'node:assert/strict'
import {runModel,runCases,scenario} from '../model10/model.mjs'
import {example} from '../model10/example.mjs'
import {methods} from '../model10/products.mjs'
const d=example(),before=structuredClone(d)
const result=runCases(d),{rows,valuation:v}=result
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' ≠ '+b)
assert.deepEqual(d,before)
assert.equal(rows.length,20)
assert.deepEqual(rows.map(r=>r.year),Array.from({length:20},(_,i)=>2016+i))
assert.equal(rows.filter(r=>r.actual).length,10)
assert.equal(rows[0].segments.length,3)
assert.equal(rows[0].products.length,9)
assert.equal(rows[0].products[0].peers.length,3)
assert.deepEqual(new Set(rows[0].products.map(p=>p.method)),new Set(methods))
near(rows[0].sales,1025.94)
near(rows[9].fcff,231.89711527)
near(rows[19].cash,4048.77688941)
near(v.price,55.55681601)
for(const [i,r] of rows.entries()){
 const {is,bs,cf}=r
 near(bs.assets,bs.debt+bs.ap+bs.equity)
 near(is.netIncome+is.interest+is.taxes,is.ebit)
 near(cf.cfo+cf.cfi+cf.cff,bs.cash-cf.openingCash)
 near(r.sales,r.products.reduce((n,p)=>n+p.sales,0))
 near(r.sales+r.elimination,r.segments.reduce((n,p)=>n+p.sales,0))
 near(r.fcff,r.segments.reduce((n,p)=>n+p.fcff,0)+r.fcffReconciliation)
 if(i){
  near(r.inv,r.capital-rows[i-1].capital)
  near(bs.equity,rows[i-1].equity+is.netIncome-cf.dividend-cf.buyback)
 }
 for(const p of r.products){
  near(p.sales,p.units*p.price*p.fx*p.take)
  assert(p.share+p.occupied<=1+1e-8&&p.utilization<=1+1e-8)
 }
}
const f=rows[10].products
near(f[1].units,f[1].market*d.forecast[0].products.product_2.share)
near(f[2].units,.7*28)
near(f[3].units,rows[9].products[3].units*.92+d.forecast[0].products.product_4.newUsers)
near(f[6].sales,f[6].gross*.16)
near(f[7].units,12*d.forecast[0].products.product_8.traffic)
const change=fn=>{const a=structuredClone(d);fn(a);return runModel(a)}
const noProject=change(a=>a.projects=[])
near(rows[11].cf.capex-noProject.rows[11].cf.capex,64)
near(rows[12].sales,noProject.rows[12].sales)
near(rows[13].products[2].capacity-noProject.rows[13].products[2].capacity,6)
const transfer=change(a=>a.forecast[0].transfers[0].amount+=10)
near(transfer.rows[10].ebit,rows[10].ebit)
near(transfer.rows[10].segments[0].ebit,rows[10].segments[0].ebit+10)
const held=change(a=>a.forecast[0].finance.dividend=1e6)
assert.equal(held.status,'hold')
const capped=change(a=>a.forecast[0].products.product_1.capacity=1)
near(capped.rows[10].products[0].units,1)
assert(capped.warnings.some(w=>w.path.includes('product_1')))
assert.equal(v.flows.length,14)
assert.deepEqual(v.flows.slice(0,10).map(t=>t.fcff),rows.slice(10).map(r=>r.fcff))
const q=(1+v.reverse)/(1+v.w)
const pv=rows[9].fcff*(Array.from({length:10},(_,i)=>q**(i+1)).reduce((a,b)=>a+b)+q**10*(1+v.g)/(v.w-v.g))
near((pv+v.inputs.cash-v.inputs.debt-v.inputs.minority)/v.inputs.shares,v.inputs.quote)
near(v.sensitivity[2][2],v.price)
near(v.option.equity,v.equity-v.terminal*.02)
const zero=change(a=>a.valuation.probability=0)
near(zero.valuation.price,v.price)
near(zero.valuation.option.price,v.price)
assert.equal(change(a=>a.valuation.fade=0).valuation.flows.length,10)
assert.equal(result.cases.length,7)
for(const c of result.cases)assert.notEqual(c.change,0)
const mixed=runModel(scenario(d,d.cases.mixed))
assert.deepEqual(mixed.rows.slice(0,10),rows.slice(0,10))
assert.deepEqual(mixed.rows[19].segments[2],rows[19].segments[2])
assert.throws(()=>scenario(d,['churn','churn']),/중복/)
assert.throws(()=>scenario(d,['oops']),/미등록/)
for(const bad of [
 a=>a.history.pop(),a=>a.forecast.pop(),a=>a.history[1].year++,
 a=>a.history[0].reported.bs.cash++,a=>a.history[0].reported.is.netIncome++,
 a=>a.history[0].reported.cf.cfo++,a=>delete a.forecast[1].products.product_2,
 a=>a.forecast[1].products.product_2.share=.95,
 a=>a.forecast[1].products.product_3.utilization=2,
 a=>a.forecast[2].regions.region_2.income=null,a=>a.forecast[0].transfers[0].to='oops',
 a=>a.valuation.shares=0,a=>a.valuation.growth=.5,a=>a.projects[0].start=2026
])assert.throws(()=>change(bad),/model10/)
console.log('10+10 model · 20 financial reconciliations, 6 drivers, 7 cases, DCF and invalid inputs OK')
near(rows[12].is.da,noProject.rows[12].is.da)
near(rows[13].is.da-noProject.rows[13].is.da,64*.085)
near(rows[12].segments[0].construction,64)
near(rows[13].segments[0].construction,0)
assert.equal(result.drivers.length,3)
const additionalPeer=change(a=>{
 for(const row of [...a.history,...a.forecast]){
  for(const p of Object.values(row.products)){
   p.peers.peer_4={...p.peers.peer_3,share:0}
  }
 }
})
near(additionalPeer.valuation.price,v.price)
const noFade=change(a=>a.valuation.fade=0)
const last=rows[19],g=d.valuation.growth
const explicit=rows.slice(10).reduce((n,r,i)=>n+r.fcff/(1+v.w)**(i+1),0)
const terminal=last.nopat*(1+g)*(1-g/d.valuation.roic)/(v.w-g)/(1+v.w)**10
near(noFade.valuation.ev,explicit+terminal)
