/* @intent 농심 연결 실적은 DART의 귀속 범위와 금액 단위를 유지한다. 소비재 대표 출고가와 국내 점유율을 연결 판매량 또는 세계 점유율로 바꾸지 않는다.
라면은 가격·수량 성장지수, 스낵은 시장·점유율 지수로 총매출을 추정하고 에누리를 차감한다. 해외 매출 추정 후 잔액은 한국에 배분한다.
FCFF에는 유·무형 현금 지출과 사용권자산 취득·변경액을 포함한다. 확인되지 않은 미래 변수는 가정으로만 관리한다. */
import {value} from '../engine/valuation.mjs'
export {value}
export const defaults={fade:4,growth:.018,roic:.09,margin:.05,beta:.8,erp:.06,kd:.045,debt_weight:.07,price:.018,volume:.021,snackMarket:.025,shareDelta:0,otherGrowth:.025,foreignGrowth:.055,capexRate:.045,keep:.75,depositRate:1,shock:.015,spread:.01,hurdle:.25,opShift:0}
export function prepare(entries){
 const years=Array.from({length:10},(_,i)=>({year:2016+i}))
 const factors={'원':1e-8,'천원':1e-5,'백만원':.01,'%':.01,'주':1e-6,'원/상자':1,'원/주':1,'백만 식':1,'USD/t':1,'명':1}
 for(const [y,k,,,v,u] of entries){
  const row=years[y-2016]
  if(!row||k in row||!Number.isFinite(v*factors[u]))throw Error('입력 오류 '+y+k)
  row[k]=v*factors[u]
 }
 for(const r of years){
  if(!(Math.abs(r.gross+r.acc+r.grant-r.net)<.00003))throw Error('유형자산 대사 '+r.year)
  if(r.year<2021)continue
  for(const gap of [r.sales-r.cost-r.sga-r.ebit,r.profit-r.parent-r.nci,r.assets-r.eq-r.liab,r.pretax-r.tax-r.profit]){
   if(!(Math.abs(gap)<.00001))throw Error('연결 대사 '+r.year)
  }
  if(!(Math.abs(r.ramen+r.snack+r.other+r.deduct-r.sales)<.02))throw Error('총매출 대사 '+r.year)
  Object.assign(r,{foreign:r.sales-r.korea,fop:r.ebit-r.kop-r.elim,ni:r.parent,margin:r.ebit/r.sales,capex:-r.ppe-r.intang,delta:-r.wc,rate:r.tax/r.pretax})
 }
 return years
}
const avg=(a,fn)=>a.reduce((s,r)=>s+fn(r),0)/a.length
export function analyze(years,inputs={}){
 const past=years.slice(-5),end=past[4],recent=past.slice(-3)
 const tax=avg(recent,r=>r.rate),x={...defaults,...inputs,quote:end.quote,rf:end.rf,shares:end.shares,minority:end.minority,
 debt:end.short+end.long+end.bond+end.lease1+end.lease2,incremental:.105}
 x.cash=end.cash+end.deposit*x.depositRate
 const w=(x.rf+x.beta*x.erp)*(1-x.debt_weight)+x.debt_weight*x.kd*(1-tax)
 const daRate=avg(recent,r=>r.da/r.sales),working=avg(recent,r=>(r.ar+r.stock-r.ap)/r.sales)
 const leaseRate=avg(recent,r=>r.lease/r.sales)
 function project(sign){
  const a=past.map(o=>({...o}))
  for(let j=1;j<=3;j++){
   const t=a.at(-1),shock=sign*x.shock
   const ramen=t.ramen*(1+x.price)*(1+x.volume+shock)
   const shrimpShare=t.shrimpShare+x.shareDelta
   if(shrimpShare<=0||shrimpShare>1)throw Error('스낵 점유율 범위 확인')
   const snack=t.snack*(1+x.snackMarket+shock)*shrimpShare/t.shrimpShare
   const other=t.other*(1+x.otherGrowth+shock),deduct=(ramen+snack+other)*end.deduct/(end.sales-end.deduct)
   const sales=ramen+snack+other+deduct,foreign=t.foreign*(1+x.foreignGrowth+shock),korea=sales-foreign
   if(korea<0)throw Error('국내 매출 음수. 해외 성장 가정을 확인하세요.')
   const kop=korea*(end.kop/end.korea+x.opShift+sign*.004),fop=foreign*(end.fop/end.foreign+x.opShift+sign*.004),elim=sales*end.elim/end.sales,ebit=kop+fop+elim
   const da=sales*daRate,capex=sales*x.capexRate,delta=(sales-t.sales)*working
   a.push({year:t.year+1,ramen,snack,other,deduct,sales,foreign,korea,kop,fop,elim,ebit,margin:ebit/sales,da,capex,delta,shrimpShare,rate:tax,ni:ebit*(1-tax)+(end.parent-end.ebit*(1-end.rate))})
  }
  a.forEach((r,i)=>{
   const prev=a[i-1]
   r.lease??=r.sales*leaseRate
   r.nopat=r.ebit*(1-r.rate);r.ebitda=r.ebit+r.da
   r.inv=r.capex+r.lease-r.da+r.delta;r.fcff=r.nopat-r.inv
   r.maintenance=r.capex*x.keep
   r.owner=r.ni+r.da-r.maintenance-r.lease-Math.max(0,r.delta)
   r.reinvest=r.inv/r.nopat
   r.growth=prev?r.sales/prev.sales-1:null
   r.inc=prev?.inv>0?(r.nopat-prev.nopat)/prev.inv:null
   r.roic=prev?r.nopat/prev.capital:null
   r.capital=i<5?r.net+r.rou+r.ar+r.stock-r.ap:prev.capital+r.inv
   if(!Number.isFinite(r.fcff+r.ebit+r.sales+r.ni+r.capital))throw Error('산출 실패 '+r.year)
  })
  return a
 }
 const rows=project(0),cases=[-1,0,1].map(sign=>value(sign?project(sign):rows,x,tax,w-sign*x.spread)),v=cases[1]
 const notes=['실판매량 미확보','국내 점유율 대용','유지투자 추정'],holds=[]
 if(!v)holds.push('영구성장률 및 자본비용 확인')
 if(x.roic<w)notes.push('안정기 자본수익률이 WACC 미만')
 if(v?.flows.slice(3).some(r=>r.inv<0))notes.push('전환기 자본회수 발생')
 if(v?.terminal>.8*v?.ev)notes.push('잔존가치 비중 80% 초과')
 if(rows.slice(5).some(r=>r.inv<=0&&r.growth>0))notes.push('추가 순투자 없는 성장')
 const target=x.quote*x.shares/100+x.debt-x.cash+x.minority
 const implied=h=>{const q=(1+h)/(1+w);return rows[4].fcff*(q+q*q+q**3*(1+(1+x.growth)/(w-x.growth)))}
 let lo=-.99,hi=3,reverse=null
 if(v&&rows[4].fcff>0&&implied(lo)<=target&&implied(hi)>=target){
  for(let i=0;i<60;i++){let m=(hi+lo)/2;if(implied(m)>target)hi=m;else lo=m}
  reverse=(lo+hi)/2
 }
 return {rows,x,w,tax,notes,holds,reverse,cases,v,working,daRate,leaseRate}
}
