export function operate(a){
 let nwc=a[0].company.opening_nwc,dep=a[0].company.depreciation,prev=[],rows=[]
 a.forEach((d,i)=>{
 const c=d.company,m=d.market,comp=d.competitor_2.share
 let sales=0,cost=0,sga=0,da=0,capex=0,parts=[]
 for(let k=1;k<=2;k++){
 const p=d['product_'+k],s=d['segment_'+k],t=prev[k]
 let {asp,asu,market_size:size,share,unit_cost:unit}=p
 if(i>=5){
 asp=t.asp*(1+m.inflation*c.price_weight+d.competitor_1.price_change*(1-c.price_weight))
 asu=t.asu*(1+m.industry*c.demand_weight+m.customers*(1-c.demand_weight)+p.extra)
 size=t.size*(1+m.industry+m.inflation+m.gdp*c.gdp_factor)
 share=Math.max(0,Math.min(1-comp,t.share+(a[i-1].competitor_2.share-comp)*c.capture+p.delta))
 unit=t.unit*(1+m.material*c.cost_weight+m.inflation*(1-c.cost_weight))
 }
 if(asp<=0||asu<0||size<=0||share+comp>1+1e-10||unit<0)throw Error(years[i]+' Product '+k+' 가격·수량·점유율 확인')
 const bottom=asp*asu,top=size*share,rev=bottom*p.weight+top*(1-p.weight),cg=rev/asp*unit,op=rev*s.sga,inv=rev*s.capex,opening=i?t.ppe:s.opening_ppe,am=opening*dep
 parts.push(prev[k]={asp,asu,size,share,unit,bottom,top,weight:p.weight,rev,cg,op,inv,am,ppe:opening+inv-am,profit:rev-cg-op-am})
 sales+=rev;cost+=cg;sga+=op;da+=am;capex+=inv
 }
 const overhead=sales*c.overhead,ebitda=sales-cost-sga-overhead,ebit=ebitda-da,nopat=ebit-Math.max(0,ebit)*c.tax
 const wc=(sales*c.dso+cost*(c.dio-c.dpo))/c.days,delta=wc-nwc,fcff=nopat+da-capex-delta
 nwc=wc
 rows.push({parts,sales,cost,sga,overhead,ebitda,da,ebit,nopat,capex,wc,delta,fcff,...m,price:d.competitor_1.price_change,comp})
 })
 return rows
}
