/* @intent 제품별 기준 전망에서 지역별 외부매출 성장률을 읽고 한국과 해외에 독립적인 충격을 준다.
충격 이후 지역 매출 합계로 연결 매출을 대체하며 제품 매출을 재합산하지 않는다. 영업이익 조정·제거는 한 번만 반영한다.
3년 동안 마진 충격을 단계적으로 적용하고 공통 엔진의 전환기·잔존가치와 금융 조정은 그대로 둔다. */
import {operatingYear,value,cashFlow} from './model.mjs'

export function mix(model,settings={kg:.01,fg:.03,km:.01,fm:.02}){
 const {x,rows,tax,w,leaseRate}=model
 const end=rows[4]
 const {kg,fg,km,fm}=settings
 if(![kg,fg,km,fm].every(n=>Number.isFinite(n)&&n>=0&&n<=.1))throw Error('충격 폭은 0~10%p입니다.')
 function run(k,f){
  const path=[end]
  for(let i=5;i<8;i++){
   const base=rows[i],before=rows[i-1],prev=path.at(-1),t=(i-4)/3
   if(before.korea<=0||before.foreign<=0)return null
   const korea=prev.korea*(base.korea/before.korea+k*kg)
   const foreign=prev.foreign*(base.foreign/before.foreign+f*fg)
   if(korea<=0||foreign<=0)return null
   const sales=korea+foreign
   const kop=korea*(end.kop/end.korea+x.opShift+t*k*km)
   const fop=foreign*(end.fop/end.foreign+x.opShift+t*f*fm)
   const elim=sales*end.elim/end.sales,ebit=kop+fop+elim
   const r=operatingYear(model,prev,{sales,korea,foreign,kop,fop,elim,ebit})
   r.rate=tax
   cashFlow(r,leaseRate)
   r.growth=sales/prev.sales-1
   r.inc=prev.inv>0?(r.nopat-prev.nopat)/prev.inv:null
   path.push(r)
  }
  const v=value(path,x,tax,w)
  if(!v)return null
  const recovery=v.flows.slice(3).reduce((s,r,i)=>s+Math.max(0,-r.inv)/(1+w)**(4+i),0)*x.unitScale/x.shares
  return {k,f,path:path.slice(1),price:v.price,adjusted:v.price-recovery}
 }
 const grid=[-1,0,1].flatMap(k=>[-1,0,1].map(f=>run(k,f)))
 if(grid[4]&&Math.abs(grid[4].price-model.v.price)>.01)throw Error('지역 조합과 기본 DCF 불일치')
 return grid
}
