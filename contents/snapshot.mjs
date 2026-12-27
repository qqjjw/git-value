/* @intent 기업별 빌드가 사용한 동일 입력에서 비교용 기본값을 생성한다. 실적 FCF와 추정 FCFF를 구분하고
금액은 백만 현지 통화로 맞춘다. 할인율 충격은 영업 추정과 AI 가정을 바꾸지 않는다. */
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {project} from '../engine/projection.mjs'
import {value,version} from '../engine/valuation.mjs'

export function snapshot(code,history,input,custom,specific=[],customBear,shiftMargin){
 const normalized={...input}
 if(!custom)for(const k of ['rate','tax','incremental','w','growth','roic']){
  assert(Number.isFinite(input[k]),code+' '+k)
  normalized[k]/=100
 }
 const model=custom??project(normalized)
 const {rows,x,v,reverse}=model
 assert(v,code+' '+model.error)
 const tax=custom?model.tax:normalized.tax
 const stress=value(rows,x,tax,v.w+.01)
 assert.equal(history.length,5)
 history.forEach(([year,fcf],i)=>{
  assert(Number.isInteger(year)&&Number.isFinite(fcf)&&year===history[0][0]+i)
 })
 const sources={nongshim:['source.json'],ottogi:['source/statements.json','../report/examples/peer007310.json'],chrw:['input/CHRW.json','input/CHRW.json.rules.json','market.json'],cprt:['input/CPRT.json','input/CPRT.json.rules.json']}[code]
 const hash=createHash('sha256')
 for(const file of sources)hash.update(fs.readFileSync(new URL('../'+code+'/'+file,import.meta.url)))
 // 각 항목은 독립적으로 한 가지 가정만 변경한다. 신뢰구간이나 확률 추정이 아니다.
 const tests=[
  ['WACC ±1%p',stress,value(rows,x,tax,v.w-.01)],
  ['영구성장률 ±0.5%p',...[-.005,.005].map(d=>value(rows,x,tax,v.w,v.g+d))],
  ...specific
 ]
 if(!custom){
  for(const [label,key,delta] of [['영업마진 ±0.5%p','ebit',normalized.sales*.005],['매출 성장률 ±2%p','rate',.02],['증분 ROIC ±3%p','incremental',.03]]){
   tests.push([label,...[-1,1].map(sign=>project({...normalized,[key]:normalized[key]+sign*delta}).v)])
  }
 }
 const impacts=tests.map(([label,a,b])=>{
  if(!a||!b)return {label,invalid:true}
  const low=Math.min(a.price,b.price,v.price),high=Math.max(a.price,b.price,v.price)
  return {label,low,high,swing:Math.max(v.price-low,high-v.price)/v.price}
 }).sort((a,b)=>(b.swing??-1)-(a.swing??-1))
 const actual=custom?{year:rows.at(-4).year,month:12,sales:rows.at(-4).sales*x.unitScale}:
  {year:input.year,month:input.month,sales:input.sales}
 assert(actual.sales>0&&Number.isInteger(actual.month))
 // 영업 가정과 할인율을 동시에 변경한다. 모든 경로는 동일한 value()로 평가한다.
 const scenario=sign=>project({...normalized,rate:normalized.rate+.02*sign,
  ebit:normalized.ebit+normalized.sales*.005*sign,w:normalized.w-.01*sign}).v
 const cases=(custom?[customBear,v,model.cases[2]]:[scenario(-1),v,scenario(1)])
  .map(q=>q?{price:q.price,w:q.w,margin:q.flows[0].margin,terminal:q.terminal/q.ev}:null)
 const perShare=x.unitScale/x.shares
 const early=v.flows.slice(0,3).reduce((n,f)=>n+f.discounted,0)
 const bridge=[early,v.pv-early,v.terminal,x.cash-x.debt-x.minority].map(n=>n*perShare)
 assert(Math.abs(bridge.reduce((a,b)=>a+b)-v.price)<1e-6)
 // 두 모형에서 마진과 가격의 선형 관계를 이용하되 실제 재평가가 기준가와 일치해야만 표시한다.
 const evaluate=shiftMargin??(delta=>project({...normalized,ebit:normalized.ebit+normalized.sales*delta}).v)
 const slope=(evaluate(.005)?.price-v.price)/.005
 const shift=(x.quote-v.price)/slope
 const implied=slope>0&&Math.abs(shift)<=.10?evaluate(shift):null
 const impliedMargin=implied&&Math.abs(implied.price-x.quote)<1e-6?
  {margin:implied.flows[0].margin,shift,verifiedPrice:implied.price}:null
 const ceiling=!impliedMargin&&shift>.10?evaluate(.10):null
 const marginLimit=ceiling?{margin:ceiling.flows[0].margin,price:ceiling.price}:null
 const data={code,actual,cases,impliedMargin,marginLimit,bridge,sources,impacts,sourceHash:hash.digest('hex'),version,history,quote:x.quote,price:v.price,stress:stress?.price??null,
  reverse,w:v.w,g:v.g,tax,terminal:v.terminal/v.ev,forecast:v.flows.slice(0,3).map(r=>[r.year,r.sales*x.unitScale,r.fcff*x.unitScale]),inputs:custom?x:input}
 const body=JSON.stringify(data,null,2)+'\n'
 const file=new URL(code+'.json',import.meta.url)
 if(process.argv.includes('--check'))assert.equal(fs.readFileSync(file,'utf8'),body,code+' 비교표 재생성 필요')
 else fs.writeFileSync(file,body)
}
