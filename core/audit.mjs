/* @intent 원본 값·기간·단위를 변환 전에 검사한다. 출처 링크는 추적용이며 원문 대조를 보증하지 않는다. */
export const units={'원':[1e-8,'억원'],'천원':[1e-5,'억원'],'백만원':[.01,'억원'],'%':[.01,'비율'],'주':[1e-6,'백만 주']}
export function validate(entries,contract,sources){
 const seen=new Set()
 for(const row of entries){
  const [y,k,id,label,v,u]=row, key=y+'/'+k,rule=contract.get(key)
  const fail=reason=>{throw Error(key+' · '+reason)}
  if(!rule||row.length!==6||!Number.isInteger(y))fail('미등록 기간 또는 계정')
  if(seen.has(key))fail('중복')
  seen.add(key)
  if(typeof label!=='string'||!label.trim()||typeof id!=='string'||!id.trim())fail('근거 누락')
  if(sources!==undefined&&!/^https:\/\/[^/]+/.test(sources?.[id]??''))fail('출처 URL 누락')
  if(!Number.isFinite(v))fail('숫자 필요')
  if(u!==rule.unit)fail('단위 오류 · '+rule.unit+' 필요')
  if(rule.check&&!rule.check(v))fail('허용 범위 이탈')
 }
 const missing=[],blocked=[]
 for(const [key,rule] of contract)if(!seen.has(key))(rule.optional?missing:blocked).push(key)
 if(blocked.length)throw Error('필수 입력 누락 '+blocked.join(', '))
 return missing
}
export function snapshot({entries,sources}){
 return Object.fromEntries(entries.map(([y,k,id,label,v,u])=>[y+'/'+k,[v,u,label,id,sources[id],units[u]??[1,u]]]))
}
export function changes(before,after){
 const result=[]
 for(const key of new Set([...Object.keys(before),...Object.keys(after)])){
  const a=before[key],b=after[key]
  if(JSON.stringify(a)!==JSON.stringify(b))result.push({key,kind:!a?'추가':!b?'삭제':JSON.stringify(a.slice(1))!==JSON.stringify(b.slice(1))?'근거·단위 변경':'수치 변경',before:a,after:b})
 }
 return result
}
export function scope(data,k){
 return JSON.stringify(Object.entries(data).filter(([key])=>key.split('/')[1]===k).sort())
}
