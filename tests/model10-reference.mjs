// 손으로 구성한 정액 영구 현금흐름 사례. example(), roll()과 재무표 생성 함수를 사용하지 않는다.
import assert from 'node:assert/strict'
import {runModel} from '../model10/model.mjs'

const statements={
 is:{sales:100,variable:40,fixed:10,overhead:10,hq:5,ebitda:35,da:10,ebit:25,
  interest:2,pretax:23,taxes:4.6,netIncome:18.4},
 bs:{cash:20,ar:10,inventory:8,ppe:100,assets:138,ap:4,debt:40,liabilities:44,equity:94},
 cf:{openingCash:20,netIncome:18.4,da:10,delta:0,cfo:28.4,capex:10,cfi:-10,
  borrowing:0,principal:0,dividend:18.4,buyback:0,cff:-18.4,closingCash:20}
}
function period(year,actual){
 return {year,basis:'manual/constant',
  regions:{domestic:{population:100,householdSize:2,income:20,spending:.7,fx:1,
   inflation:0,gdpGrowth:0,materialGrowth:0}},
  products:{item:{penetration:.5,frequency:2,substitution:0,marketPrice:10,share:.2,
   capacity:12,fixed:10,peers:{rival:{price:10,share:.4,capacity:25,margin:.1,capex:10,capital:80}},
   ...(actual?{units:10,price:10,unitCost:4}:{priceGrowth:0,productivity:0,peerWeight:.5,materialWeight:.5})}},
  segments:{factory:{maintenance:10,expansion:0,overhead:10,
   ...(actual?{ar:10,inventory:8,ap:4,da:10}:{dso:36.5,dio:73,dpo:36.5,depreciationRate:.1})}},
  transfers:[],finance:{tax:.2,interestRate:.05,hq:5,borrowing:0,principal:0,buyback:0,dividend:18.4},
  ...(actual?{reported:structuredClone(statements)}:{})}
}
const input={
 schema:'model10/1',currency:'USD',baseYear:2023,transferPolicy:'settled-consumed',
 products:{item:{region:'domestic',segment:'factory',method:'market'}},
 opening:{cash:20,debt:40,equity:94,segments:{factory:{ppe:100,nwc:14}}},
 history:Array.from({length:10},(_,i)=>period(2014+i,true)),
 forecast:Array.from({length:10},(_,i)=>period(2024+i,false)),projects:[],
 valuation:{quote:18,shares:10,unitScale:1,reserve:0,minority:0,rf:.04,beta:1,erp:.08,kd:.05,
  debt_weight:.25,tax:.2,growth:0,margin:.25,roic:.1,incremental:.1,fade:0,probability:0,severity:0}
}
function near(a,b){assert(Number.isFinite(a)&&Math.abs(a-b)<1e-8,a+' vs '+b)}
const result=runModel(input)
for(const row of result.rows){
 for(const [key,statement] of Object.entries(statements))
  for(const [account,expected] of Object.entries(statement))near(row[key][account],expected)
 near(row.fcff,20)
 near(row.capital,114)
 near(row.economicProfit,8.6)
}
const v=result.valuation
// WACC = 12% × 75% + 5% × 80% × 25%. 영업가치 = 20 / 10%.
near(v.w,.1)
near(v.ev,200)
near(v.terminal,200/1.1**10)
near(v.equity,180)
near(v.price,18)
near(v.reverse,0)
assert.equal(v.flows.at(-1).year,2033)
assert.equal(result.status,'calculated')
const bad=structuredClone(input)
bad.history[3].reported.cf.cfo+=1
assert.throws(()=>runModel(bad),/2017.reported.cf.cfo/)
const shifted=structuredClone(input)
shifted.forecast[0].segments.factory.dso=73
const adjusted=runModel(shifted)
near(adjusted.rows[10].fcff,10)
near(adjusted.rows[11].fcff,30)
near(adjusted.valuation.ev,200-10/1.1+10/1.1**2)
const fee=structuredClone(input)
fee.forecast[0].finance.interestRate=.1
const cost=runModel(fee)
near(cost.rows[10].is.netIncome,16.8)
near(cost.valuation.ev,200)
console.log('Independent 20-year statements, perpetuity, working-capital timing and interest checks OK')

import {statementsCSV} from '../model10/statements.mjs'
const lines=statementsCSV(result).trim().split('\r\n').map(line=>line.split(','))
assert(lines.every(line=>line.length===24))
assert.deepEqual(lines[0].slice(13,15),['2023A','2024E'])
assert.equal(lines.find(line=>line[2]==='fcff')[23],'20')
assert.equal(lines.find(line=>line[2]==='inc')[4],'')
for(const [g,values] of Object.entries(statements))
 for(const key of Object.keys(values))assert.equal(lines.filter(line=>line[2]===g+'.'+key).length,1)
