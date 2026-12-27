/* @intent 제품별 독립 시장에서 현지 통화의 연간 단가와 수량을 산출하고 연결 통화로 한 번만 환산한다.
시장 점유율은 수량 기준이다. GMV는 플랫폼 매출에 더하지 않는다. 실제 판매량은 별도 관측값을 쓴다. */
import {check,number,fields,sum,ratio,matching} from './check.mjs'
export const methods=['units','market','capacity','subscription','platform','stores']
export function product({id,spec,p,r,prev,priorRegion,actual,year,peerIds,warn,tax,rate}){
 const path=year+'.products.'+id
 const {method,region,segment}=spec
 check(methods.includes(method),path+'.method')
 fields(p,path,'penetration substitution share',0,1)
 fields(p,path,'frequency marketPrice fixed capacity')
 check(p.marketPrice>0&&p.capacity>0,path+' 가격·공급 한도')
 const market=r.population/r.householdSize*p.penetration*p.frequency*(1-p.substitution)
 check(market>0,path+' 시장 수량')
 matching(p.peers,peerIds,path+'.peers')
 const peers=peerIds.map(key=>{
  const peer=p.peers[key],loc=path+'.peers.'+key
  fields(peer,loc,'price capacity capex capital')
  fields(peer,loc,'share',0,1)
  number(peer.margin,loc+'.margin',-2,1)
  const units=market*peer.share
  check(peer.price>0&&units<=peer.capacity+1e-8,loc+' 생산능력')
  const sales=units*peer.price*(method==='platform'?number(peer.take,loc+'.take',0,1):1)
  const op=sales*peer.margin,prior=prev?.peers.find(t=>t.key===key)
  return {key,...peer,units,sales,utilization:ratio(units,peer.capacity),shareDelta:prior?peer.share-prior.share:null,operatingReturn:ratio(op,peer.capital),roic:ratio(op-Math.max(op,0)*tax,prior?.capital)}
 })
 const occupied=sum(peers,'share')
 const peerPrice=ratio(peers.reduce((n,row)=>n+row.price*row.units,0),sum(peers,'units'))??p.marketPrice
 check(occupied+p.share<=1+1e-10,path+' 계획 점유율 합계 초과')
 let price,unitCost,demand,realIncomeGrowth=null
 if(actual){
  fields(p,path,'units price unitCost')
  ;({price,unitCost,units:demand}=p)
 }else{
  fields(p,path,'priceGrowth productivity',-.99,5)
  fields(p,path,'peerWeight materialWeight',0,1)
  realIncomeGrowth=r.income*r.spending/(priorRegion.income*priorRegion.spending)/(1+r.inflation)-1
  const peerGrowth=peerPrice/prev.peerPrice-1
  price=prev.price*(1+p.priceGrowth+r.inflation*(1-p.peerWeight)+peerGrowth*p.peerWeight)
  unitCost=prev.unitCost*(1+r.inflation*(1-p.materialWeight)+r.materialGrowth*p.materialWeight)/(1+p.productivity)
  switch(method){
   case 'units':
    fields(p,path,'incomeBeta gdpBeta rateBeta')
    number(p.demandGrowth,path+'.demandGrowth',-.99,5)
    demand=prev.units*(1+p.demandGrowth+p.incomeBeta*realIncomeGrowth+p.gdpBeta*r.gdpGrowth-p.rateBeta*(rate-prev.rate))
    break
   case 'market': demand=market*p.share;break
   case 'capacity': demand=p.capacity*number(p.utilization,path+'.utilization',0,1);break
   case 'subscription':
    demand=prev.units*(1-number(p.churn,path+'.churn',0,1))+number(p.newUsers,path+'.newUsers',0)
    break
   case 'platform': demand=market*p.share;break
   case 'stores': demand=number(p.stores,path+'.stores',0)*number(p.traffic,path+'.traffic',0);break
  }
 }
 check(price>0&&Number.isFinite(demand)&&demand>=0,path+' 가격·수요')
 const limit=Math.min(p.capacity,market*(1-occupied))
 if(actual)check(demand<=limit+1e-7,path+' 실적 점유율 또는 생산능력 초과')
 const units=actual?demand:Math.min(demand,Math.max(0,limit))
 if(units+1e-7<demand)warn(path,'수요가 생산능력 또는 잔여 시장 초과')
 const take=method==='platform'?number(p.take,path+'.take',0,1):1
 const gross=units*price*r.fx,sales=gross*take,variable=units*unitCost*r.fx,fixed=p.fixed*r.fx
 const contribution=sales-variable,benchmark=market*p.share*p.marketPrice*take*r.fx
 const gap=ratio(sales-benchmark,benchmark)
 if(gap!=null&&Math.abs(gap)>.2)warn(path,'시장 기준 매출과 20% 초과 괴리')
 if(contribution<=fixed)warn(path,'제품 고정비 미회수')
 const share=units/market
 return {id,segment,region,method,market,rate,marketGrowth:prev?market/prev.market-1:null,marketValue:market*p.marketPrice*r.fx,
  peerPrice,peers,occupied,remaining:Math.max(0,1-occupied-share),supply:p.capacity+sum(peers,'capacity'),
  realIncomeGrowth,price,unitCost,fx:r.fx,demand,units,unserved:demand-units,capacity:p.capacity,
  utilization:units/p.capacity,share,shareDelta:prev?share-prev.share:null,
  gross,take,sales,benchmark,gap,variable,fixed,contribution,profit:contribution-fixed,
  breakEvenUnits:ratio(p.fixed,price*take-unitCost)}
}
