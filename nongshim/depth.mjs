/* @intent 연결 실적의 제품·지역 구분을 별도 대사한다. 지역 영업손익을 외부고객 매출로 나눈 값은 분석용 비율이다.
전기 마진을 먼저 적용하고 교차 효과는 마진 변화에 포함한다. 해외 마진 시험은 추정 3년에만 적용해 공통 DCF로 재평가한다. */
import {analyze} from './model.mjs'
export function bridge(a,b){
 const change=k=>b[k]-a[k]
 const products=['ramen','snack','other','deduct'].map(change)
 const regions=[['korea','kop'],['foreign','fop']].map(([sale,profit])=>{
  const before=a[profit]/a[sale],after=b[profit]/b[sale]
  return {before,after,sales:change(sale),size:change(sale)*before,margin:b[sale]*(after-before),profit:change(profit)}
 })
 const elimination=change('elim')
 const sum=xs=>xs.reduce((m,n)=>m+n,0)
 if(Math.abs(sum(products)-change('sales'))>.04||Math.abs(sum(regions.map(r=>r.size+r.margin))+elimination-change('ebit'))>1e-5)throw Error('실적 증감 대사 오류')
 return {products,regions,elimination,sales:change('sales'),profit:change('ebit')}
}
export function study(years,current){
 const {rows,x,v,w}=current
 const [a,b,end]=rows.slice(2,5),last=rows[7]
 const history=rows.slice(0,5)
 // 매출 증가 효과와 원가율·판관비율 효과는 지역별 증감과 같은 영업이익을 다른 축으로 설명한다.
 const costBridge=[(end.sales-b.sales)*b.margin,
  end.sales*(b.cost/b.sales-end.cost/end.sales),end.sales*(b.sga/b.sales-end.sga/end.sales)]
 if(Math.abs(costBridge.reduce((a,n)=>a+n,0)-(end.ebit-b.ebit))>.0001)throw Error('비용률 분해 대사 실패')
 const currentRate=end.fop/end.foreign+x.opShift
 const evaluate=(rate,depositRate)=>analyze(years,{...x,depositRate},rate-currentRate).v
 const withoutRecovery=test=>test.price-test.flows.slice(3).reduce((s,r,i)=>s+Math.max(0,-r.inv)/(1+w)**(4+i),0)*x.unitScale/x.shares
 const rates=[end.fop/end.foreign,b.fop/b.foreign,a.fop/a.foreign]
 const scenarios=[0,.5,1].map(deposit=>{
  const base=evaluate(currentRate,deposit)
  const slope=(evaluate(currentRate+.005,deposit)?.price-base?.price)/.005
  const solve=price=>{
   const rate=currentRate+(price-base?.price)/slope
   if(!(slope>0&&rate>=0&&rate<=.2))return null
   const test=evaluate(rate,deposit)
   if(!test||Math.abs(test.price-price)>.01)return null
   return {rate,price:test.price,adjusted:withoutRecovery(test),recovery:test.flows.slice(3).some(f=>f.inv<0)}
  }
  return {deposit,values:rates.map(rate=>{
   const test=evaluate(rate,deposit)
   return test?{price:test.price,adjusted:withoutRecovery(test)}:null
  }),required:solve(x.quote),safe:solve(x.quote/(1-x.hurdle))}
 })
 const invested=last.capital-end.capital
 const added=last.nopat-end.nopat
 const ratio=invested>0?added/invested:null
 const next=v.flows[3]
 const transition=next?{year:next.year,delta:next.fcff-last.fcff,earnings:next.nopat-last.nopat,release:last.inv-next.inv}:null
 const sum=fn=>history.reduce((s,r)=>s+fn(r),0)
 const calendar=rows.slice(1).map((r,i)=>({year:r.year,roic:r.roic,spread:r.roic-w,economic:r.nopat-rows[i].capital*w}))
 return {history,costBridge,calendar,rates,scenarios,transition,invested,added,ratio,
  cfo:sum(r=>r.cfo),cashInvestment:sum(r=>r.capex),profit:sum(r=>r.profit),
  annual:bridge(b,end),cycle:bridge(rows[0],end),forecast:bridge(end,last)}
}
