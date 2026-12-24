import {analyze} from './valuation.mjs'
import {parse,header} from './input.mjs'

export const auditVersion='3.0'
const signature=JSON.stringify
const groups=rows=>{
 const map=new Map()
 for(const t of rows){
  const [year,,entity,metric,unit,,source,rawUnit,,factor]=t.fields
  const pattern=source.split('/').map(s=>s===year?'{YYYY}':s).join('/')
  const key=signature([entity,metric,t.kind,unit,pattern,rawUnit,+factor,t.label])
  if(!map.has(key))map.set(key,{key,entity,metric,unit,pattern,rawUnit,factor,kind:t.kind,label:t.label,rows:[]})
  map.get(key).rows.push(t)
 }
 for(const g of map.values())g.rows.sort((a,b)=>a.id.localeCompare(b.id))
 return map
}
function sensitivity(group,data,price){
 if(!(price>0)||['flag','years'].includes(group.unit)||group.metric==='days')return []
 return [-.1,.1].map(delta=>{
  const d=structuredClone(data)
  for(const {fields:[y,,e,m]} of group.rows){
   const v=d[y-2021][e][m]*=1+delta
   if(v>1&&['weight','share','price_weight','demand_weight','capture','cost_weight','tax','overhead','depreciation','sga','debt_weight','maintenance','hurdle'].includes(m))return null
  }
  try{
   const r=analyze(d)
   return r.v&&!r.holds.some(x=>x.includes('점유율'))?r.v.price/price-1:null
  }catch{return null}
 })
}
export function build(parsed,previous=[],sample=[],savedIssues=[]){
 const {inputs,data}=parsed,model=analyze(data),old=new Map(previous.map(t=>[t.id,t])),before=groups(previous)
 const rules=[...groups(inputs).values()],issues=[],samples=[],historical=new Map()
 for(const t of [...inputs].sort((a,b)=>a.id.localeCompare(b.id))){
  const [y,,e,m,u,v]=t.fields,k=e+'.'+m,prev=historical.get(k)
  const reasons=[]
  if(prev&&+y===+prev.fields[0]+1){
   const diff=Math.abs(+v-Number(prev.fields[5]))
   if(u==='rate'?diff>=.10:u!=='flag'&&diff>0&&diff>=Math.abs(+prev.fields[5])*.5)reasons.push('전년 급변 '+prev.fields[5]+' → '+v)
  }
  if(old.has(t.id)&&signature(t.fields)!==signature(old.get(t.id).fields))reasons.push('기존 입력 수정')
  if(previous.length&&!old.has(t.id))reasons.push('신규 입력')
  if(reasons.length)issues.push({key:'row:'+t.id,label:t.label,reason:reasons.join(' / '),rows:[t],old:old.get(t.id)})
  historical.set(k,t)
 }
 for(const g of rules){
  const prior=before.get(g.key)
  const changed=g.rows.some(t=>old.has(t.id)&&!prior?.rows.some(q=>q.id===t.id))
  g.state=changed?'규칙 변경':!prior?'신규':signature(prior.rows.map(t=>t.fields))===signature(g.rows.map(t=>t.fields))?'동일':'값·범위 변경'
  g.previous=prior
  g.effects=sensitivity(g,data,model.v?.price)
  g.impact=Math.max(-1,...g.effects.filter(Number.isFinite).map(Math.abs))
 }
 rules.sort((a,b)=>b.impact-a.impact)
 for(const msg of [...model.holds,...model.notes]){
  const year=msg.match(/^20\d\d/)?.[0]
  issues.push({key:'model:'+msg,label:msg,reason:model.holds.includes(msg)?'평가 보류':'경제 가정',rows:[],year})
 }
 for(const issue of savedIssues){
  if(!issue.key.startsWith('row:'))continue
  const row=inputs.find(t=>'row:'+t.id===issue.key)
  if(!row)continue
  const at=issues.findIndex(i=>i.key===issue.key)
  const retained={...issue,rows:[row],label:row.label}
  if(at<0)issues.push(retained);else issues[at]=retained
 }
 for(const id of sample){
  const t=inputs.find(t=>t.id===id)
  if(t)samples.push({key:'sample:'+id,label:t.label,reason:'표본 대사',rows:[t]})
 }
 return {rules,issues,samples,model}
}
export function draw(inputs,n=5){
 const a=inputs.map(t=>t.id)
 for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a.slice(0,n)
}
export function compare(saved,parsed,dict,version){
 if(saved.auditVersion!==auditVersion||saved.version!==version)throw Error('감사 또는 계산 버전 불일치')
 const previous=parse([header,...saved.records.map(t=>t.fields.join(','))].join('\n'),dict).inputs
 const same=previous.every(t=>parsed.inputs.some(r=>r.id===t.id&&signature(t.fields)===signature(r.fields)))
 const sample=same?saved.sample:draw(parsed.inputs)
 if(!Array.isArray(sample)||sample.length!==5||new Set(sample).size!==5||!sample.every(id=>parsed.inputs.some(t=>t.id===id)))throw Error('표본 목록 오류')
 // Keep unresolved revisions visible when the next file changes a different row.
 const carried=saved.issues.filter(issue=>same||(
  saved.decisions[issue.key]?.status!=='승인'&&parsed.inputs.some(t=>'row:'+t.id===issue.key&&
   previous.some(p=>p.id===t.id&&signature(p.fields)===signature(t.fields)))))
 const board=build(parsed,previous,sample,carried)
 const decisions={}
 for(const g of [...board.rules,...board.issues,...board.samples]){
  const mark=saved.decisions[g.key]
  if(!mark||!['승인','보류','미검토'].includes(mark.status)||typeof mark.memo!=='string')continue
  if(same||g.state==='동일'||g.kind==='실적'&&g.state==='값·범위 변경'||mark.status==='보류')decisions[g.key]=mark
 }
 return {board,decisions,same}
}
