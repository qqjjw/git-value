/* @intent 제품별 자료가 없는 경우 최근 12개월 연결 영업마진을 유지하고 매출 성장과 증분 ROIC로 3년간 순투자를 추정한다.
실제 CFO−CAPEX를 FCFF로 대체하지 않는다. 역산 기준액도 동일한 재투자율로 정상화한 추정치다. */
import {value,reverseGrowth,sensitivityGrid} from './valuation.mjs'

export function project(input){
 const {year,sales,ebit,shares,cash,debt,minority,quote,reserve,tax,w,rate,incremental,roic,growth}=input
 const missing=Object.entries({year,sales,ebit,shares,cash,debt,minority,quote,reserve,tax,w,rate,incremental,roic,growth})
  .filter(([,n])=>!Number.isFinite(n)).map(([k])=>k)
 if(missing.length)return {error:'필수 입력 부족 · '+missing.join(', ')}
 if(!(sales>0&&ebit>0&&shares>0&&quote>0&&reserve>=0&&debt>=0&&cash>=reserve&&
      rate>=0&&incremental>rate&&growth>=0&&w>growth&&roic>growth))
  return {error:'매출·영업이익·주식 수·현금 확인 / 증분 ROIC > 매출 성장률, WACC 및 안정기 ROIC > 영구성장률 필요'}
 const margin=ebit/sales
 const x={cash:cash-reserve,debt,minority,shares,quote,unitScale:1,incremental,roic,growth,margin,fade:4}
 const rows=[{year,sales,nopat:ebit*(1-tax)}]
 for(let i=1;i<=3;i++){
  const prev=rows.at(-1),sales=prev.sales*(1+rate),nopat=sales*margin*(1-tax)
  const inv=(nopat-prev.nopat)/incremental
  rows.push({year:year+i,sales,margin,growth:rate,nopat,inv,inc:incremental,fcff:nopat-inv})
 }
 const v=value(rows,x,tax,w)
 if(!v)return {error:'기준연도·세율·현금흐름 확인'}
 const normalized=rows[0].nopat*(1-rate/incremental)
 return {v,rows,x,normalized,reverse:reverseGrowth(normalized,x,w),
  sensitivity:sensitivityGrid(rows,x,tax,w)}
}
