import {operate} from './operating.mjs'
export const version='2.0.0'
export function value(rows,x,tax,w,g=x.growth){
 if(!(w>g&&g>=0&&g<x.roic&&w>0))return null
 const flows=[],last=rows[7]
 let sales=last.sales,profit=last.nopat,pv=0
 if(!(sales>0&&rows[6].sales>0&&profit>0))return null
 const add=(year,sales,margin,nopat,inv,fcff,roi)=>{
  const discounted=fcff/(1+w)**(year-2025)
  pv+=discounted
  flows.push({year,sales,margin,nopat,inv,fcff,discounted,roi})
 }
 rows.slice(5).forEach((r,i)=>add(2026+i,r.sales,r.margin,r.nopat,r.inv,r.fcff,r.inc))
 for(let j=1;j<=x.fade;j++){
  const t=j/x.fade,blend=(a,b)=>a*(1-t)+b*t
  sales*=1+blend(last.growth,g)
  const margin=blend(last.margin,x.margin),roi=blend(x.incremental,x.roic),next=sales*margin*(1-tax)
  if(!(next>0))return null
  const inv=(next-profit)/roi
  add(2028+j,sales,margin,next,inv,next-inv,roi)
  profit=next
 }
 const normalized=profit*(1+g)*(1-g/x.roic),terminal=normalized/(w-g)/(1+w)**flows.length
 const ev=pv+terminal,equity=ev-x.debt+x.cash-x.minority,price=equity*100/x.shares
 if(!Number.isFinite(price))return null
 return {flows,pv,normalized,terminal,ev,equity,price,w,g,mos:price>0?1-x.quote/price:null,loss:Math.max(0,1-Math.max(0,price)/x.quote)}
}
export function analyze(data,overrides={}){
 const a=structuredClone(data),x=Object.assign(a[4].dcf,overrides),tax=a[7].company.tax
 const w=(x.rf+x.erp*x.beta)*(1-x.debt_weight)+x.kd*(1-tax)*x.debt_weight
 const notes=[],holds=[],rows=operate(a)
 let capital=a[0].company.opening_nwc+a[0].segment_1.opening_ppe+a[0].segment_2.opening_ppe
 const ratio=(n,d)=>d>0?n/d:null
 rows.forEach((r,i)=>{
  const prev=rows[i-1],c=a[i].company,year=2021+i
  const inv=r.capex-r.da+r.delta,maintenance=r.capex*c.maintenance,end=r.wc+r.parts.reduce((s,b)=>s+b.ppe,0)
  Object.assign(r,{year,inv,maintenance,expansion:r.capex-maintenance,owner:c.net_income+r.da-maintenance-c.base_wc,ni:c.net_income,base:c.base_wc,margin:ratio(r.ebit,r.sales),growth:prev?ratio(r.sales-prev.sales,prev.sales):null,roic:ratio(r.nopat,capital),reinvest:ratio(inv,r.nopat),inc:prev?ratio(r.nopat-prev.nopat,prev.inv):null,required:prev?ratio(r.nopat-prev.nopat,x.incremental):null})
  if(Math.abs(end-capital-inv)>1e-6||Math.abs(r.fcff-r.nopat+end-capital)>1e-6||Math.abs(r.parts.reduce((s,b)=>s+b.profit,0)-r.overhead-r.ebit)>1e-6)throw Error(year+' 자본 또는 손익 대사 실패')
  capital=end
  if(!Object.values(r).filter(z=>typeof z==='number').every(Number.isFinite))throw Error(year+' 연산 범위 초과')
  if(i<5)return
  if(r.growth>.1&&inv<=0)notes.push(year+' 고성장 대비 순투자 부족')
  if(r.required>prev.inv*1.25&&r.required>0)notes.push(year+' 이익 증가에 필요한 전년 투자액이 모형보다 25% 이상 큼')
  if(r.margin>c.peer)notes.push(year+' 업계 상단 마진 초과')
  if(r.inc!=null&&r.inc<w&&prev.inv>0)notes.push(year+' 증분 수익률이 자본비용 미만')
  r.parts.forEach((b,k)=>{
   const implied=b.rev/b.size
   if(implied+r.comp>1.000001)holds.push(year+' Product '+(k+1)+' 인식 점유율 합계 초과')
   if(b.share>prev.parts[k].share&&r.comp>=prev.comp)notes.push(year+' Product '+(k+1)+' 점유율 증가의 출처 확인')
   if(Math.abs(b.bottom-b.top)>.1*b.top)notes.push(year+' Product '+(k+1)+' 두 매출 추정 차이 10% 초과')
  })
 })
 const cases=[-1,0,1].map(sign=>{
  const d=structuredClone(a)
  for(const o of d.slice(5))o.market.industry+=sign*x.shock
  try{
   const r=sign?operate(d):rows
   if(sign)r.forEach((b,i)=>{b.growth=i?b.sales/r[i-1].sales-1:0;b.margin=b.ebit/b.sales;b.inv=b.nopat-b.fcff})
   return value(r,x,tax,w-sign*x.spread)
  }catch(err){if(!sign)throw err;return null}
 })
 const v=cases[1]
 if(!v)holds.push('WACC > 영구성장률 ≥ 0, 안정기 ROIC > 영구성장률, 정상화 이익 양수 조건 확인')
 if(!x.understood||!x.moat||!x.governance)holds.push('사업 이해·경쟁우위·자본배분 중 미확인 항목 존재')
 if(rows.slice(0,5).some(r=>r.ebit<=0))holds.push('과거 영업적자 발생')
 if(rows[4].ebitda<=0||x.debt-x.cash>4*rows[4].ebitda)holds.push('순차입금 부담 확인')
 if(x.growth>x.macro)notes.push('영구성장률이 장기 명목성장률 초과')
 if(x.roic<w&&x.growth>0)notes.push('안정기 증분 ROIC가 WACC 미만으로 성장 시 가치 훼손')
 if(v?.terminal>.8*v?.ev)notes.push('잔존가치 비중 80% 초과')
 if(v?.flows.slice(3).some(r=>r.inv<0))notes.push('전환기 자본 회수 가정 확인')
 if(v?.price<=0)holds.push('보통주 가치가 양수가 아님')
 // Solve for the constant annual FCFF growth sustaining the observed price.
 const target=x.quote*x.shares/100+x.debt-x.cash+x.minority
 const implied=h=>rows[4].fcff*([1,2,3].reduce((s,t)=>s+((1+h)/(1+w))**t,0)+((1+h)/(1+w))**3*(1+x.growth)/(w-x.growth))
 let lo=-.99,hi=3,reverse=null
 if(v&&rows[4].fcff>0&&implied(lo)<=target&&implied(hi)>=target){
  for(let i=0;i<70;i++){let mid=(lo+hi)/2;if(implied(mid)<target)lo=mid;else hi=mid}
  reverse=(lo+hi)/2
 }
 return {rows,x,tax,w,cases,v,notes,holds,reverse}
}
