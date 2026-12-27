// @intent 기존 DCF를 보존하고, 안정기 ROIC를 전체 투하자본의 수익률로 읽을 때 필요한
// 자본을 별도로 추정한다. 전환기 자본/매출 비율이 직선으로 이동한다는 분석자 가정이다.
import {value} from '../engine/valuation.mjs'

export function thesis(result){
 const {rows,valuation:v}=result
 const last=rows.at(-1),x=v.inputs
 const factor=x.unitScale/x.shares
 const explicit=v.flows.slice(0,10).reduce((a,b)=>a+b.discounted,0)
 let balance=last.capital
 const original=v.flows.slice(10).map(f=>({...f,capital:balance+=f.inv}))
 const minimum=Math.min(last.capital,...original.map(f=>f.capital))
 const required=v.flows.at(-1).nopat*(1+v.g)/x.roic
 const base={explicit,original,minimum,required,balance}
 if(!x.fade||last.capital<=0)return base
 function bridge(margin,roic,w=v.w){
  if(roic<=v.g||margin<=0)return null
  const d=value(rows,{...x,margin,roic},x.tax,w)
  if(!d)return null
  const start=last.capital/last.sales,end=(1+v.g)*margin*(1-x.tax)/roic
  let prior=last.capital
  const flows=d.flows.slice(10).map((f,i)=>{
   const capital=f.sales*(start+(end-start)*(i+1)/x.fade)
   const inv=capital-prior,fcff=f.nopat-inv
   prior=capital
   return {year:f.year,sales:f.sales,nopat:f.nopat,capital,inv,fcff,discounted:fcff/(1+w)**(11+i)}
  })
  const pv10=d.flows.slice(0,10).reduce((a,b)=>a+b.discounted,0)
  const transition=flows.reduce((a,b)=>a+b.discounted,0)
  const ev=pv10+transition+d.terminal,equity=ev+x.cash-x.debt-x.minority
  return {margin,roic,w,flows,pv10,transition,terminal:d.terminal,ev,equity,price:equity*factor}
 }
 const adjusted=bridge(x.margin,x.roic)
 if(!adjusted)return base
 // 고정 매출·세율·ROIC 아래 마진에 대해 선형이다. 0~100% 안의 재계산 결과만 채택한다.
 const high=bridge(1,x.roic),mid=bridge(.5,x.roic)
 const slope=2*(high.price-mid.price)
 const implied=.5+(x.quote-mid.price)/slope
 const reverse=implied>0&&implied<=1?bridge(implied,x.roic):null
 return {...base,adjusted,implied:reverse&&Math.abs(reverse.price-x.quote)<1e-6?implied:null,
  noMoat:bridge(x.margin,v.w),higherRisk:bridge(x.margin,x.roic,v.w+.01),
  flatMargin:bridge(rows[9].margin,x.roic),slope}
}
