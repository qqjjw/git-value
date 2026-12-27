import {reviewFlags} from './committee.mjs'
// 저장된 수치와 새 빌드만 비교한다. 기준 종가가 새로 수집됐다는 가정은 하지 않는다.
export function assess(r,s,margin){
 const passes=p=>p>0&&r.quote<=p*(1-margin/100)
 const tests=r.impacts.filter(t=>!t.invalid)
 const switchers=tests.filter(t=>passes(t.low)!==passes(t.high))
 const low=Math.min(r.price,...tests.map(t=>t.low)),high=Math.max(r.price,...tests.map(t=>t.high))
 const messages=[],base=s.base,rule=s.rule
 const add=(priority,text)=>messages.push({priority,text})
 for(const issue of reviewFlags(r,s))add(1,issue)
 const last=r.history.at(-1)
 const metrics={positive:r.history.filter(([,v])=>v>0).length,fcf:last[1],decline:last[1]-r.history.at(-2)[1]}
 const observed=metrics[rule?.metric]
 if(rule&&Number.isFinite(observed)&&observed<rule.limit)
  add(0,'반증 조건 충족 · '+metricNames[rule.metric]+' '+Number(observed.toFixed(2))+' < '+rule.limit)
 if(tests.length<r.impacts.length)add(1,'일부 가정에서 DCF 산출 불가')
 if(base){
  const prior=base.price>0&&base.quote<=base.price*(1-margin/100)
  if(passes(r.price)!==prior)add(1,passes(r.price)?'가격 조건 신규 충족':'가격 조건 이탈')
  if(base.price!==r.price||base.quote!==r.quote)add(2,'기준가 또는 주당가치 변경')
  if(base.sourceHash!==r.sourceHash||base.version!==r.version)add(3,'원천 자료 또는 엔진 버전 변경')
  if(JSON.stringify(base)!==JSON.stringify(r)&&!messages.length)add(4,'기타 비교 데이터 변경')
 }
 if(!base||s.margin!==margin||JSON.stringify(base)!==JSON.stringify(r)){
  if(switchers.length)add(2,switchers[0].label+' 적용 시 가격 조건 변동')
  else if(passes(r.price))add(3,'기본 가격 조건 충족')
  else if(!base)add(5,'첫 검토 · '+(tests[0]?.label??'산출 조건')+' 확인')
 }
 return {messages:messages.sort((a,b)=>a.priority-b.priority),switchers,low,high,passes,metrics}
}
export const metricNames={positive:'최근 5년 FCF 흑자 횟수',fcf:'최근 결산 FCF (백만 현지통화)',decline:'전년 대비 FCF 증감액 (백만 현지통화)'}

export function logOf(s){
 return s.log??(s.base?[{base:s.base,date:s.date,note:s.note,legacy:true}]:[])
}
// 같은 목표 기간에 여러 번 저장했다면 가장 이른 기록만 통계에 반영한다.
export function errorsOf(log,current){
 const actuals=new Map(),errors=new Map()
 for(const r of [...log.map(e=>e.base),current]){
  const a=r.actual
  if(a?.sales>0)actuals.set(a.year+'-'+a.month,a.sales)
 }
 for(const e of log){
  const a=e.base.actual
  if(!a)continue
  const [year,sales]=e.base.forecast[0],period=year+'-'+a.month
  const actual=actuals.get(period)
  if(year===a.year+1&&actual>0&&!errors.has(period))errors.set(period,{period,error:sales/actual-1})
 }
 return [...errors.values()]
}
