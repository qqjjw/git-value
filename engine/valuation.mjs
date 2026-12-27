import {operate} from './operating.mjs'
export const version='3.0.0'
export function wacc(x,tax){
 return (x.rf+x.erp*x.beta)*(1-x.debt_weight)+x.kd*(1-tax)*x.debt_weight
}
// 영업 모형의 마지막 horizon개 행은 명시 추정치다. 금액 단위 / 주식 수 단위를 호출자가 명시한다.
export function value(rows,x,tax,w,g=x.growth){
 if(!(w>g&&g>=0&&g<x.roic&&w>0))return null
 const horizon=x.horizon??3
 if(![3,10].includes(horizon)||rows.length<=horizon)return null
 const forecast=rows.slice(-horizon),base=rows.at(-horizon-1),last=forecast.at(-1)
 if(!Number.isInteger(base?.year)||!Number.isInteger(x.fade)||x.fade<0||x.fade>15||
    ![x.cash,x.debt,x.minority,x.shares,x.unitScale,x.incremental,x.roic,x.margin,tax,w,g,last.growth].every(Number.isFinite)||
    x.unitScale<=0||x.shares<=0||x.incremental<=0||tax<0||tax>=1)return null
 if(forecast.some((r,i)=>r.year!==base.year+i+1||![r.sales,r.margin,r.nopat,r.inv,r.fcff].every(Number.isFinite)||
    r.sales<=0||Math.abs(r.nopat-r.inv-r.fcff)>1e-6))return null
 const flows=[]
 let sales=last.sales,profit=last.nopat,pv=0
 if(!(sales>0&&profit>0))return null
 const add=(year,sales,margin,nopat,inv,fcff,roi)=>{
  const discounted=fcff/(1+w)**(year-base.year)
  pv+=discounted
  flows.push({year,sales,margin,nopat,inv,fcff,discounted,roi})
 }
 forecast.forEach(r=>add(r.year,r.sales,r.margin,r.nopat,r.inv,r.fcff,r.inc))
 for(let j=1;j<=x.fade;j++){
  const t=j/x.fade,blend=(a,b)=>a*(1-t)+b*t
  sales*=1+blend(last.growth,g)
  const margin=blend(last.margin,x.margin),roi=blend(x.incremental,x.roic),next=sales*margin*(1-tax)
  if(!(next>0))return null
  const inv=(next-profit)/roi
  add(last.year+j,sales,margin,next,inv,next-inv,roi)
  profit=next
 }
 const normalized=profit*(1+g)*(1-g/x.roic),terminal=normalized/(w-g)/(1+w)**flows.length
 const ev=pv+terminal,equity=ev-x.debt+x.cash-x.minority,price=equity*x.unitScale/x.shares
 if(!Number.isFinite(price))return null
 return {flows,pv,normalized,terminal,ev,equity,price,w,g,mos:price>0&&x.quote>0?1-x.quote/price:null,loss:x.quote>0?Math.max(0,1-Math.max(0,price)/x.quote):null}
}
export function analyze(data,overrides={}){
 const a=structuredClone(data),x=Object.assign(a[4].dcf,overrides),tax=a[7].company.tax
 x.unitScale=100
 const w=wacc(x,tax)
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
   if(sign)r.forEach((b,i)=>{b.year=rows[i].year;b.growth=i?b.sales/r[i-1].sales-1:0;b.margin=b.ebit/b.sales;b.inv=b.nopat-b.fcff})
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
 const reverse=v?reverseGrowth(rows[4].fcff,x,w):null
 return {rows,x,tax,w,cases,v,notes,holds,reverse}
}

// 역산은 명시 기간 동안 일정한 FCFF 증가율 이후 즉시 영구 성장으로 전환하는 별도 진단이다.
export function reverseGrowth(fcff,x,w){
 if(!(fcff>0&&x.quote>0&&w>x.growth))return null
 const target=x.quote*x.shares/x.unitScale+x.debt-x.cash+x.minority
 const implied=h=>{
  const q=(1+h)/(1+w)
  const n=x.horizon??3
  let sum=q+q*q+q**3
  for(let i=4;i<=n;i++)sum+=q**i
  return fcff*(sum+q**n*(1+x.growth)/(w-x.growth))
 }
 let lo=-.99,hi=3
 if(!(implied(lo)<=target&&implied(hi)>=target))return null
 for(let i=0;i<70;i++){
  const mid=(lo+hi)/2
  if(implied(mid)<target)lo=mid
  else hi=mid
 }
 return (lo+hi)/2
}

export const offsets=[-.01,-.005,0,.005,.01]
export function sensitivityGrid(rows,x,tax,w){
 return offsets.map(dw=>offsets.map(dg=>value(rows,x,tax,w+dw,x.growth+dg)))
}

// AI 손실 시나리오는 기본 FCFF와 잔존가치를 수정하지 않고 최종 지분가치에만 적용한다.
export function adjustEquity(v,x,probability,severity){
 if(![probability,severity].every(n=>Number.isFinite(n)&&n>=0&&n<=1))return null
 const loss=v.terminal*probability*severity,equity=v.equity-loss
 return {loss,equity,price:equity*x.unitScale/x.shares}
}
