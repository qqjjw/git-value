export const header='year,period,entity,metric,unit,value,source,raw_unit,raw_value,factor,rationale'
const ratios='share price_weight demand_weight capture cost_weight tax overhead depreciation weight sga debt_weight maintenance hurdle'.split(' ')
const signed='gdp inflation customers industry material price_change extra delta net_income base_wc opening_nwc margin peer'.split(' ')
const positive='quote asp market_size shares roic incremental days'.split(' ')
export function parse(text,dict){
 const [h,...lines]=text.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/)
 if(h!==header)throw Error('CSV 열 또는 버전 불일치. 표준 양식을 확인하세요.')
 const inputs=[],errors=[],data=Array.from({length:8},()=>({})),seen=new Set()
 for(const [i,line] of lines.entries()){
  const fields=line.split(',').map(s=>s.trim().replace(/^"([^"]*)"$/,'$1'))
  const [y,p,e,m,u,v,src,rawUnit,raw,factor,why]=fields,key=e+'.'+m,id=y+' '+key,d=dict[key],n=+v
  const fail=t=>errors.push((i+2)+'행 '+id+' '+t)
  if(fields.length!==11||fields.some(s=>!s||s.includes('"'))){fail('빈칸 또는 열 오류');continue}
  if(!d?.years?.includes(+y)||String(+y)!==y||p!==(y<2026?'A':'E')||d.unit!==u){fail('키·기간·단위 불일치');continue}
  if(seen.has(id)){fail('중복');continue}
  seen.add(id)
  if(![v,raw,factor].every(z=>/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(z)&&Number.isFinite(+z))||
   !(rawUnit===u&&+factor===1||rawUnit==='percent'&&u==='rate'&&+factor===.01)||Math.abs(raw*factor-n)>1e-10*Math.max(1,Math.abs(n)))fail('원천값 × 계수 또는 단위 오류')
  if((!signed.includes(m)&&n<0)||(positive.includes(m)&&n<=0)||(ratios.includes(m)&&n>1)||(u==='flag'&&![0,1].includes(n))||(m==='fade'&&(!Number.isInteger(n)||n>15))||(m==='days'&&n!==(y%4?365:366))||(u==='rate'&&n<=-1&&m!=='margin'))fail('허용 범위 위반')
  ;(data[y-2021][e]??={})[m]=n
  inputs.push({fields,id,label:d.label,kind:p==='E'||e==='dcf'&&!['debt','cash','minority','shares','quote'].includes(m)||m==='depreciation'?'가정':'실적'})
 }
 for(const [k,d] of Object.entries(dict))for(const y of d.years)if(!seen.has(y+' '+k))errors.push(y+' '+k+' 누락')
 if(errors.length)throw Error(errors.join('\n'))
 return {data,inputs}
}
