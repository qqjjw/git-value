/* @intent 실제 회사와 무관한 가상 복합기업의 입력을 결정론적으로 생성한다. 실적 재무표도 모의 데이터다.
손익·현금·자본의 독립 대사와 수치 회귀 테스트는 tests/model10.mjs에서 수행한다. */
import {roll} from './model.mjs'

export function example(){
 const segments=['segment_1','segment_2','segment_3'],regions=['region_1','region_2','region_3']
 const methods=['units','market','capacity','subscription','subscription','subscription','platform','stores','platform']
 const products=Object.fromEntries(methods.map((method,i)=>['product_'+(i+1),{
  method,region:regions[i%3],segment:segments[Math.floor(i/3)]}]))
 const units=[12,14,16,9,10,11,18,13,15]
 const table=(keys,fn)=>Object.fromEntries(keys.map((k,i)=>[k,fn(i,k)]))
 function period(i){
  const actual=i<10,year=2016+i,q=1.015**i,volume=1.02**i
  return {
   year,basis:actual?'synthetic/ledger/'+year:'synthetic/plan/'+year,
   regions:table(regions,j=>({population:(240+j*40)*1.005**i,householdSize:2.4,income:42*1.036**i,
    spending:.62+j*.02,gdpGrowth:.018+j*.003,inflation:.015,materialGrowth:.01+.003*(i%4),fx:[1,.92,1.1][j]})),
   products:table(Object.keys(products),(j,id)=>{
    const unitPrice=[12,11,10,9,8,7,30,12,36][j],price=unitPrice*q,platform=products[id].method==='platform'
    const p={penetration:.8,substitution:.05,frequency:1.6*1.015**i,marketPrice:price,share:units[j]/(1.6*.8*.95*(100+j%3*40/2.4)),
     fixed:(5+j)*q,capacity:26+j,
     peers:table(['peer_1','peer_2','peer_3'],k=>({...(platform?{take:.16}:{}),price:price*(.94+.05*k),share:.12+k*.025,
      capacity:55+k*5,margin:.12+k*.02,capex:12*q,capital:130*q}))}
    if(platform)p.take=.16
    if(actual)return {...p,price,units:units[j]*volume,unitCost:price*(platform?.068:.58)}
    Object.assign(p,{priceGrowth:.003,productivity:.004,peerWeight:.3,materialWeight:.4})
    switch(products[id].method){
     case 'units':Object.assign(p,{demandGrowth:.01,incomeBeta:.5,gdpBeta:.4,rateBeta:.8});break
     case 'capacity':p.utilization=.7;break
     case 'subscription':p.churn=.08;p.newUsers=units[j]*volume*.11;break
     case 'stores':p.stores=10+Math.floor(i/5);p.traffic=units[j]*volume/p.stores;break
    }
    return p
   }),
   segments:table(segments,j=>({overhead:(23+j)*q,maintenance:18*q,expansion:10*q,
    ...(actual?{ar:46*volume,inventory:28*volume,ap:21*volume,da:20*q}:{dso:45,dio:52,dpo:35,depreciationRate:.085})})),
   transfers:[{from:segments[0],to:segments[1],amount:5*q}],
   finance:{hq:32*q,tax:.24,interestRate:.045,borrowing:5,principal:8,buyback:18,dividend:55}
  }
 }
 const d={schema:'model10/1',baseYear:2025,currency:'USD',transferPolicy:'settled-consumed',
  products,opening:{cash:280,debt:180,equity:970,segments:table(segments,()=>({ppe:240,nwc:50}))},
  history:Array.from({length:10},(_,i)=>period(i)),forecast:Array.from({length:10},(_,i)=>period(10+i)),
  projects:[{product:'product_3',spend:2027,start:2029,cost:64,capacity:6}],
  valuation:{unitScale:1,shares:100,quote:47,reserve:120,minority:4,rf:.035,beta:1.1,erp:.055,kd:.05,debt_weight:.15,
   tax:.24,fade:4,growth:.02,roic:.11,incremental:.15,margin:.18,probability:.2,severity:.1},
  shocks:{
   manufacturing:[{path:'products.product_3.utilization',add:.08,from:3},{path:'products.product_1.demandGrowth',add:.02}],
   churn:[{path:'products.product_4.churn',add:.04},{path:'products.product_5.churn',add:.03}],
   platform:[{path:'products.product_7.take',add:-.025}],
   recession:[{path:'regions.region_1.gdpGrowth',add:-.03,to:3},{path:'regions.region_2.fx',add:-.09,to:4}],
   competitor:[{path:'products.product_1.peers.peer_1.price',add:-2,from:2}]
  },
  cases:{manufacturing:['manufacturing'],retentionRisk:['churn'],mixed:['manufacturing','churn'],
    feePressure:['platform'],macro:['recession'],competition:['competitor'],combined:['recession','competitor','churn','platform']}
 }
 const {rows}=roll(d)
 d.history.forEach((p,i)=>{
  const {is,bs,cf}=rows[i]
  p.reported={is,bs,cf}
 })
 return d
}
