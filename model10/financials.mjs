/* @intent 사업부 간 거래는 당기 전량 소비, 결제 완료로 가정한다. 내부이익이 기말 재고에 남는 경우는 지원하지 않는다.
순투자=현금 설비투자−상각+영업운전자본 증감. 금융비용과 주주환원은 FCFF 밖에서 처리한다. */
import {check,fields,number,ratio,same,sum,matching} from './check.mjs'

export function segment(id,products,plan,prev,transfers,year,actual,projects){
 const path=year+'.segments.'+id
 fields(plan,path,'maintenance expansion overhead')
 const group=products.filter(p=>p.segment===id)
 check(group.length,path+' 제품 없음')
 const external=sum(group,'sales'),variable=sum(group,'variable'),fixed=sum(group,'fixed')
 const internal=sum(transfers.filter(t=>t.from===id),'amount')
 const purchases=sum(transfers.filter(t=>t.to===id),'amount')
 const sales=external+internal,contribution=sales-variable-purchases
 const ebitda=contribution-fixed-plan.overhead
 const spending=sum(projects.filter(t=>t.spend===year),'cost')
 const construction=sum(projects.filter(t=>t.spend<=year&&t.start>year),'cost')
 const expansion=plan.expansion+spending
 const capex=plan.maintenance+expansion
 let da,ar,inventory,ap
 if(actual){
  fields(plan,path,'ar inventory ap da')
  ;({ar,inventory,ap,da}=plan)
 }else{
  fields(plan,path,'dso dio dpo')
  fields(plan,path,'depreciationRate',0,1)
  // 기초 순장부액 중 당기 미가동 건설중자산을 제외한다. 이전 결산에 지출한 증설분은 가동 연도부터 상각한다.
  da=(prev.ppe-construction+spending)*plan.depreciationRate
  ar=external*plan.dso/365
  inventory=variable*plan.dio/365
  ap=variable*plan.dpo/365
 }
 const ppe=prev.ppe+capex-da,nwc=ar+inventory-ap,capital=ppe+nwc
 check(ppe>=construction,path+' 음수 순설비')
 const delta=nwc-prev.nwc,inv=capex-da+delta,ebit=ebitda-da
 same(prev.capital+inv,capital,path+' 투자자본')
 return {id,external,internal,purchases,sales,variable,contribution,fixed,overhead:plan.overhead,
  ebitda,da,ebit,margin:ratio(ebit,sales),operatingLeverage:ratio(contribution,ebit),
  breakEvenSales:ratio(fixed+plan.overhead+da,ratio(contribution,sales)),
  maintenance:plan.maintenance,expansion,construction,capex,ppe,ar,inventory,ap,nwc,capital,delta,inv}
}

export function consolidate(year,segments,finance,prev,w,warn){
 const path=year+'.finance',total=k=>sum(segments,k)
 fields(finance,path,'hq borrowing principal buyback dividend')
 fields(finance,path,'tax interestRate',0,1)
 const {hq,borrowing,principal,buyback,dividend,tax,interestRate}=finance
 const elimination=total('internal')
 same(elimination,total('purchases'),year+' 내부매입')
 const sales=total('sales')-elimination,variable=total('variable')
 same(sales,total('external'),year+' 외부매출')
 check(sales>0,year+' 연결 매출')
 const ebitda=sales-variable-total('fixed')-total('overhead')-hq
 const da=total('da'),ebit=ebitda-da
 same(ebit,total('ebit')-hq,year+' 영업손익')
 const debt=prev.debt+borrowing-principal
 check(debt>=0,path+' 초과 상환')
 const interest=(prev.debt+debt)/2*interestRate
 const pretax=ebit-interest,taxes=Math.max(0,pretax)*tax,netIncome=pretax-taxes
 const capex=total('capex'),delta=total('delta'),inv=total('inv')
 const cfo=netIncome+da-delta,cfi=-capex,cff=borrowing-principal-dividend-buyback
 const cash=prev.cash+cfo+cfi+cff,equity=prev.equity+netIncome-dividend-buyback
 const ar=total('ar'),inventory=total('inventory'),ap=total('ap'),ppe=total('ppe')
 const assets=cash+ar+inventory+ppe,liabilities=debt+ap
 same(assets,liabilities+equity,year+' BS')
 const capital=total('capital'),nopat=ebit-Math.max(0,ebit)*tax,fcff=nopat-inv
 same(fcff,cfo-capex+interest+taxes-Math.max(0,ebit)*tax,year+' FCFF')
 const roic=ratio(nopat,prev.capital)
 const inc=prev.year?ratio(nopat-prev.nopat,prev.inv):null
 if(cash<0)warn(path,'현금 부족 · 조달 계획 필요')
 if(assets<=0||equity<0)warn(path,'자본 또는 자산 확인')
 if(inc!=null&&inc<w)warn(path,'증분 ROIC가 WACC 미만')
 if(prev.sales<sales&&inv<=0)warn(path,'순재투자 없는 성장')
 for(const s of segments){
  s.nopat=s.ebit-Math.max(0,s.ebit)*tax
  s.fcff=s.nopat-s.inv
  const prior=prev.segments.find(p=>p.id===s.id)
  s.roic=ratio(s.nopat,prior.capital)
  s.incremental=prev.year?ratio(s.nopat-prior.nopat,prior.inv):null
  s.economicProfit=s.nopat-prior.capital*w
 }
 const taxDifference=segments.reduce((n,s)=>n+Math.max(0,s.ebit)*tax,0)-Math.max(0,ebit)*tax
 const fcffReconciliation=-hq+taxDifference
 same(fcff,total('fcff')+fcffReconciliation,year+' 사업부 FCFF와 본사 조정')
 const is={sales,variable,fixed:total('fixed'),overhead:total('overhead'),hq,ebitda,da,ebit,interest,pretax,taxes,netIncome}
 const bs={cash,ar,inventory,ppe,assets,ap,debt,liabilities,equity}
 const cf={openingCash:prev.cash,netIncome,da,delta,cfo,capex,cfi,borrowing,principal,dividend,buyback,cff,closingCash:cash}
 return {year,is,bs,cf,segments,elimination,cash,debt,equity,sales,ebit,capital,nopat,inv,fcff,
  margin:ebit/sales,growth:prev.year?sales/prev.sales-1:null,roic,inc,
  reinvestment:ratio(inv,nopat),economicProfit:nopat-prev.capital*w,
  cashConversion:ratio(cfo,netIncome),fcffReconciliation}
}

export function reconcile(report,row){
 for(const k of ['is','bs','cf']){
  matching(report?.[k],Object.keys(row[k]),row.year+'.reported.'+k)
  for(const [key,n] of Object.entries(row[k])){
   const path=row.year+'.reported.'+k+'.'+key
   same(number(report?.[k]?.[key],path),n,path)
  }
 }
}
