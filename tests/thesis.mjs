import assert from 'node:assert/strict'
import {example} from '../model10/example.mjs'
import {runModel,scenario} from '../model10/model.mjs'
import {thesis} from '../model10/thesis.mjs'
const d=example()
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,[a,b].join(' / '))
for(const names of [[],...Object.values(d.cases)]){
 const input=scenario(d,names),m=runModel(input),t=thesis(m),a=t.adjusted
 const x=m.valuation.inputs
 close(a.flows.at(-1).capital*x.roic,a.flows.at(-1).nopat*(1+x.growth))
 close(a.terminal,m.valuation.terminal)
 close(a.pv10,t.explicit)
 close(m.rows.at(-1).capital+a.flows.reduce((n,r)=>n+r.inv,0),t.required)
 close(a.equity,a.pv10+a.transition+a.terminal+x.cash-x.debt-x.minority)
 assert.ok(t.implied>0)
 input.valuation.margin=t.implied
 close(thesis(runModel(input)).adjusted.price,x.quote)
}
const t=thesis(runModel(d))
assert.equal(t.adjusted.price.toFixed(2),'44.80')
assert.ok(t.minimum<0)
d.valuation.quote=1e6
assert.equal(thesis(runModel(d)).implied,null)
d.valuation.fade=0
assert.equal(thesis(runModel(d)).adjusted,undefined)
console.log('PASS capital bridge, implied margin and edge cases')
