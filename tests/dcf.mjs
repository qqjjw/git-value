import assert from 'node:assert/strict'
import fs from 'node:fs'
import {project} from '../engine/projection.mjs'
import {value,adjustEquity} from '../engine/valuation.mjs'
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)
for(const [code,expected] of [['cprt',23.5108720305],['chrw',62.7317251944]]){
 const page=fs.readFileSync(code+'/index.html','utf8')
 assert(page.includes('src="../report/dcf.mjs"'))
 const data=JSON.parse(page.match(/id="dcf-input">(.+?)<\/script>/)[1])
 for(const key of ['rate','tax','incremental','w','growth','roic'])data[key]/=100
 const {v,x,rows,sensitivity,normalized,reverse}=project(data)
 near(v.price,expected)
 near(sensitivity[2][2].price,expected)
 assert(sensitivity[3][2].price<v.price)
 assert.deepEqual(v.flows.map(r=>r.year),[2027,2028,2029,2030,2031,2032,2033])
 for(const [i,f] of v.flows.entries()){
  near(f.nopat-f.inv,f.fcff)
  near(f.fcff/(1+data.w)**(i+1),f.discounted)
 }
 const tv=v.flows.at(-1).nopat*1.025*(1-.025/data.roic)/(data.w-.025)/(1+data.w)**7
 near(tv,v.terminal)
 near((v.pv+tv+data.cash-data.reserve-data.debt-data.minority)/data.shares,expected)
 const q=(1+reverse)/(1+data.w)
 near(normalized*(q+q*q+q**3*(1+1.025/(data.w-.025))),data.quote*data.shares+data.debt+data.minority-x.cash)
 near(project({...data,year:2030}).v.price,expected)
 near(value(rows,{...x,unitScale:100},data.tax,data.w).price,100*expected)
 const copy=structuredClone(v)
 near(adjustEquity(v,x,0,1).price,v.price)
 near(adjustEquity(v,x,.3,.2).equity,v.equity-.06*tv)
 assert.deepEqual(copy,v)
 assert.equal(adjustEquity(v,x,1.1,0),null)
 for(const k of ['shares','ebit','sales','tax','cash','debt','minority','incremental','w','roic','growth','rate']){
  const bad=project({...data,[k]:null})
  assert.match(bad.error,/필수 입력 부족/)
  assert(!bad.v)
 }
 for(const bad of [{shares:0},{w:data.growth},{roic:data.growth},{tax:1}])assert(!project({...data,...bad}).v)
 for(const bad of [{year:2033},{fcff:0},{inv:null}]){
  const changed=structuredClone(rows)
  Object.assign(changed[1],bad)
  assert.equal(value(changed,x,data.tax,data.w),null)
 }
 console.log(code,'DCF OK',v.price)
}
