/* @intent 열 이름과 출처 파일명을 연결하고, 비용 부호는 해당 계정의 모든 기간·범위에서 같은 산식이 성립할 때만 반전한다.
두 귀속 묶음은 순이익·총포괄이익 직후의 행과 양쪽 합계가 모두 맞을 때만 분리한다. 근거가 모자란 값은 보류하고 자동 결정의 이유를 남긴다. */
import {transform} from './transform.mjs'
import {guessFields} from './input.mjs'
export function automate(data,filename='',rules={}){
 const base=rules.automaticBase??rules
 const config={...base,automaticBase:base,fields:{...guessFields(data).fields,...base.fields},defaults:{...base.defaults},decisions:[]}
 const log=msg=>config.decisions.push(msg)
 if(filename&&!config.fields.source&&!data.defaults?.source&&!config.defaults.source){
  config.defaults.source=filename
  log('출처 열 없음 · 입력 파일명 사용')
 }
 const {records}=transform(data,config)
 const byPeriod=new Map()
 for(const r of records){
  const id=JSON.stringify([r.scope,r.year])
  if(!byPeriod.has(id))byPeriod.set(id,[])
  byPeriod.get(id).push(r)
 }
 const periods=[...byPeriod.values()]
 if(!Object.hasOwn(base,'invert')){
  config.invert=[]
  for(const [a,b,k,name] of [['sales','grossProfit','cost','매출원가'],['grossProfit','ebit','sga','판매비와관리비'],['pretax','profit','tax','법인세비용']]){
   const tests=[]
   for(const rows of periods){
    if(!rows.some(r=>r.key===k&&!r.reason))continue
    const [start,end,cost]=[a,b,k].map(key=>rows.find(r=>r.key===key&&r.value!=null)?.value)
    tests.push(start==null||end==null||cost==null?null:[start-end,cost])
   }
   if(tests.length&&tests.every(t=>t&&Math.abs(t[0]+t[1])<1e-8)&&tests.some(t=>Math.abs(t[0]-t[1])>=1e-8)){
    config.invert.push(k)
    log(name+' · '+tests.length+'개 구간에서 두 합계 차액과 부호가 반대여서 반전')
   }
  }
 }
 const position=r=>r.scope+'|'+r.locator+'|'+r.label
 const safe=r=>r&&!r.reason&&r.issues.every(s=>s==='중복 후보')&&r.factor!=null
 const val=r=>Number(String(r.raw).trim().replaceAll(',','').replace(/^\((.+)\)$/,'-$1'))*r.factor
 const moves=new Set(),blocked=new Set()
 for(const rows of periods){
  const candidates=rows.filter(r=>['parent','nci'].includes(r.key))
  const pairs=rows.filter(r=>['profit','comprehensive'].includes(r.key))
  if(candidates.length!==4||pairs.length!==2||new Set(pairs.map(r=>r.key)).size!==2||
     !pairs.every(t=>{
      const [p,n]=[1,2].map(offset=>rows.find(r=>r.index===t.index+offset))
      return [t,p,n].every(safe)&&p.source===t.source&&n.source===t.source&&p.key==='parent'&&n.key==='nci'&&Math.abs(val(t)-val(p)-val(n))<1e-8
     })){
   for(const r of candidates)blocked.add(position(r))
   continue
  }
  const total=pairs.find(r=>r.key==='comprehensive')
  for(const r of candidates)([1,2].includes(r.index-total.index)?moves:blocked).add(position(r))
 }
 if(moves.size&&![...moves].some(k=>blocked.has(k))){
  config.aliases={...config.aliases}
  for(const r of records)if(moves.has(position(r)))config.aliases[position(r)]=r.key==='parent'?'comprehensiveParent':'comprehensiveNci'
  log('순이익과 총포괄이익 각각의 직후 두 행과 합계를 확인해 귀속액 분리')
 }
 return config
}
