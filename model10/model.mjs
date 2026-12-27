import {ids,matching,check,fields,number,sum,same} from './check.mjs'
import {product} from './products.mjs'
import {segment,consolidate,reconcile} from './financials.mjs'
import {value,reverseGrowth,wacc,sensitivityGrid,adjustEquity,version} from '../engine/valuation.mjs'

function initial(opening,segments){
 fields(opening,'opening','cash debt equity')
 matching(opening.segments,segments,'opening.segments')
 const parts=segments.map(id=>{
  const s=opening.segments[id]
  fields(s,id,'ppe')
  number(s.nwc,id+'.nwc')
  return {id,ppe:s.ppe,nwc:s.nwc,capital:s.ppe+s.nwc}
 })
 const capital=sum(parts,'capital')
 same(opening.cash+capital,opening.debt+opening.equity,'opening')
 return {...opening,segments:parts,capital}
}

function schedule(d){
 const {valuation:x}=d
 check(d.schema==='model10/1'&&/^[A-Z]{3}$/.test(d.currency)&&Number.isInteger(d.baseYear),'schema/currency/baseYear')
 check(d.transferPolicy==='settled-consumed','당기 결제·소비 내부거래만 지원')
 check(d.history?.length===10&&d.forecast?.length===10,'실적 10년 + 추정 10년 필요')
 fields(x,'valuation','quote shares unitScale beta erp kd incremental reserve')
 fields(x,'valuation','growth roic debt_weight tax probability severity',0,1)
 number(x.rf,'rf',-.1,1)
 number(x.margin,'margin',0,1)
 check(Number.isInteger(x.fade)&&x.fade>=0&&x.fade<=15,'fade')
 check(x.shares*x.quote*x.unitScale*x.incremental>0&&x.tax<1,'양수 주가·주식·배율·증분 ROIC 및 세율 확인')
 const w=wacc(x,x.tax)
 check(w>x.growth&&x.roic>x.growth,'WACC 및 안정기 ROIC > 영구성장률 필요')
 const products=ids(d.products,'products'),segments=ids(d.opening?.segments,'opening.segments')
 const regions=ids(d.history[0].regions,'regions'),peers=ids(d.history[0].products?.[products[0]]?.peers,'peers')
 for(const id of products){
  const {region,segment}=d.products[id]
  check(regions.includes(region)&&segments.includes(segment),id+' 지역/부문 연결')
 }
 check(Array.isArray(d.projects),'projects')
 for(const t of d.projects){
  check(products.includes(t.product)&&Number.isInteger(t.spend)&&Number.isInteger(t.start)&&
   t.spend>d.baseYear&&t.start>t.spend&&t.start<=d.baseYear+10,'증설 기간 또는 제품')
  fields(t,'project','cost capacity')
  check(t.cost>0&&t.capacity>0,'증설 금액·능력')
 }
 return {products,segments,regions,peers,w}
}

// 가상 입력 제작과 실제 실행이 영업 산식을 공유한다. 실적 원장 검증은 runModel에서 강제한다.
export function roll(d){
 const {products,segments,regions,peers,w}=schedule(d)
 let prev=initial(d.opening,segments)
 const warnings=[],warn=(path,issue)=>warnings.push({path,issue})
 const rows=[...d.history,...d.forecast].map((p,i)=>{
  const year=d.baseYear-9+i,actual=i<10
  check(p?.year===year,year+' 연도 순서')
  check(typeof p.basis==='string'&&p.basis.trim(),year+' 근거')
  for(const [k,keys] of [['regions',regions],['products',products],['segments',segments]])matching(p[k],keys,year+'.'+k)
  for(const key of regions){
   const r=p.regions[key],path=year+'.regions.'+key
   fields(r,path,'population householdSize income spending fx',Number.EPSILON)
   fields(r,path,'gdpGrowth inflation materialGrowth',-.99,5)
   check(r.spending<=1,path+' 소비성향')
  }
  check(Array.isArray(p.transfers),year+' transfers')
  for(const t of p.transfers){
   check(segments.includes(t.from)&&segments.includes(t.to)&&t.from!==t.to,year+' 내부거래 당사자')
   number(t.amount,year+' 내부거래 금액',0)
  }
  fields(p.finance,year+'.finance','tax interestRate',0,1)
  const lines=products.map(id=>{
   const spec=d.products[id],a=p.products[id]
   const capacity=number(a.capacity,year+'.'+id+'.capacity',0)+sum(d.projects.filter(t=>t.product===id&&t.start<=year),'capacity')
   return product({id,spec,p:{...a,capacity},r:p.regions[spec.region],prev:prev.products?.find(t=>t.id===id),
    priorRegion:prev.regions?.[spec.region],actual,year,peerIds:peers,warn,tax:p.finance.tax,rate:p.finance.interestRate})
  })
  const parts=segments.map((id,j)=>segment(id,lines,p.segments[id],prev.segments[j],p.transfers,year,actual,
   d.projects.filter(t=>d.products[t.product].segment===id)))
  const row=consolidate(year,parts,p.finance,prev,w,warn)
  row.actual=actual
  row.basis=p.basis
  row.products=lines
  row.transfers=p.transfers
  row.finance=p.finance
  row.regions=p.regions
  row.regionalSales=Object.fromEntries(regions.map(k=>[k,sum(lines.filter(t=>t.region===k),'sales')]))
  same(Object.values(row.regionalSales).reduce((a,b)=>a+b),row.sales,year+' 지역 매출')
  prev=row
  return row
 })
 return {rows,warnings,w}
}

export function runModel(d){
 const {rows,warnings,w}=roll(d)
 d.history.forEach((p,i)=>reconcile(p.reported,rows[i]))
 const end=rows[9],a=d.valuation
 check(a.reserve<=end.cash,'기준 가용 현금 부족')
 const x={...a,horizon:10,cash:end.cash-a.reserve,debt:end.debt,minority:number(a.minority,'minority',0)}
 const v=value(rows,x,x.tax,w)
 check(v,'DCF 산출 불가 · 정상 이익 및 추정치 확인')
 const warning=issue=>warnings.push({path:'valuation',issue})
 if(v.ev<=0||v.price<=0)warning('영업 또는 지분가치 비양수')
 if(v.terminal>.8*v.ev)warning('잔존가치 비중 80% 초과')
 if(v.flows.slice(10).some(r=>r.inv<0))warning('전환기 순자본 회수 가정')
 if(x.roic<w)warning('안정기 ROIC가 자본비용 미만')
 if(v.flows[10]&&Math.abs(v.flows[10].fcff-rows[19].fcff)>.3*Math.abs(rows[19].fcff))warning('첫 전환기 FCFF 변화 30% 초과')
 const funding=rows.some(r=>r.cash<0)
 const drivers=end.segments.map((s,i)=>{
  const future=rows.slice(10).map(r=>r.segments[i])
  return {id:s.id,firstPositiveYear:rows.slice(10).find(r=>r.segments[i].ebit>0)?.year??null,
    cumulativeInvestment:sum(future,'inv'),cumulativeFCFF:sum(future,'fcff')}
 })
 const reverse=reverseGrowth(end.fcff,x,w)
 const sensitivity=sensitivityGrid(rows,x,x.tax,w).map(line=>line.map(cell=>cell?.price??null))
 for(const [id,s] of end.segments.entries()){
  const path=rows.slice(10).map(r=>r.segments[id])
  if(s.ebit<=0&&path.every(t=>t.ebit<=0))warning(s.id+' 10년 내 흑자 전환 없음')
 }
 const option=adjustEquity(v,x,x.probability,x.severity)
 return {schema:d.schema,engine:version,baseYear:d.baseYear,currency:d.currency,rows,warnings,drivers,
  status:funding||v.price<=0?'hold':warnings.length?'review':'calculated',
  valuation:{...v,inputs:x,reverse,sensitivity,option}}
}

// 조합은 이름 붙은 변화 묶음만 적용한다. 입력에 없는 필드, 중복 수정, 실적 수정은 거부한다.
export function scenario(d,names){
 check(Array.isArray(names),'시나리오 이름 배열')
 const copy=structuredClone(d),touched=new Set()
 for(const name of names){
  check(Object.hasOwn(d.shocks,name)&&Array.isArray(d.shocks[name])&&d.shocks[name].length,name+' 미등록 충격')
  for(const {path,add,from=1,to=10} of d.shocks[name]){
   check(Number.isInteger(from)&&from>=1&&Number.isInteger(to)&&to<=10&&from<=to,'충격 기간')
   const keys=path.split('.')
   check(['regions','products','segments','finance'].includes(keys[0])&&keys.every(k=>/^[A-Za-z][A-Za-z0-9_]*$/.test(k)),path)
   const last=keys.pop()
   for(let i=from-1;i<to;i++){
    let node=copy.forecast[i]
    for(const k of keys){
     check(node&&Object.hasOwn(node,k),path)
     node=node[k]
    }
    const key=i+'.'+path
    check(node&&Object.hasOwn(node,last)&&!touched.has(key),path+' 미등록 또는 중복')
    touched.add(key)
    node[last]=number(node[last],path)+number(add,path+'.add')
   }
  }
 }
 return copy
}
export function runCases(d){
 const base=runModel(d),cases=[]
 check(d.cases&&typeof d.cases==='object'&&!Array.isArray(d.cases),'cases 객체 필요')
 for(const [name,names] of Object.entries(d.cases)){
  const {valuation:v,status,warnings}=runModel(scenario(d,names))
  cases.push({name,names,status,price:v.price,change:v.price-base.valuation.price,ev:v.ev,warnings:warnings.length})
 }
 return {...base,cases}
}
