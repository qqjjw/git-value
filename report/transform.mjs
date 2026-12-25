/* @intent USD 보고서는 달러를 백만 달러로만 환산한다. 원본 열과 행 위치를 보존하며 연도별 표를 한 값씩 분리한다. 주석 번호와 공백만 정리하고 사전에 명시한 계정만 매핑한다.
비용이 음의 기여액으로 공시된 표에서는 invert로 지정한 계정만 부호를 반전한다. 환입의 부호도 유지되도록 절댓값은 쓰지 않는다.
직접 제외한 행은 사유와 원문을 남기고 계산과 중복 판정에서 뺀다. 같은 범위·기간·계정에 여러 후보가 있으면 전부 보류한다. 누락, 미지원 단위, 잘못된 숫자는 0으로 채우지 않는다. */
export function csv(text,delimiter=','){
 const rows=[]
 let row=[],field='',quoted=false
 for(let i=0;i<text.length;i++){
  const c=text[i]
  if(quoted){
   if(c!=='"')field+=c
   else if(text[i+1]==='"'){field+='"';i++}
   else quoted=false
  }else if(c==='"'&&!field)quoted=true
  else if(c===delimiter){row.push(field);field=''}
  else if(c==='\r'||c==='\n'){
   if(row.length||field)rows.push([...row,field])
   row=[];field=''
  }else field+=c
 }
 if(quoted)throw Error('CSV 따옴표가 닫히지 않았습니다.')
 if(row.length||field)rows.push([...row,field])
 const header=rows.shift()?.map(x=>x.trim())
 if(!header||new Set(header).size!==header.length||header.includes(''))throw Error('CSV 열 이름 중복 또는 누락')
 return rows.map((r,i)=>{
  if(r.length!==header.length)throw Error('CSV 열 개수 불일치 · 행 '+(i+2))
  return Object.fromEntries(header.map((k,j)=>[k,r[j]]))
 })
}
export function parse(text){
 text=text.replace(/^\uFEFF/,'').trim()
 const raw=/^[\[{]/.test(text)?JSON.parse(text):csv(text)
 const table=Array.isArray(raw)?{rows:raw}:raw
 if(!table.rows?.length||!Array.isArray(table.rows))throw Error('CSV 또는 JSON rows 배열 필요')
 return table
}
const money={원:1e-8,천원:1e-5,백만원:.01,억원:1,KRW:1e-8}
const definitions=[
 ['sales','매출액','매출','Revenue'],['cost','매출원가','Cost of Revenue'],['grossProfit','매출총이익','Gross Profit'],
 ['sga','판매비와관리비','판매관리비'],['ebit','영업이익','영업이익(손실)','Operating Income'],
 ['pretax','법인세비용차감전순이익'],['tax','법인세비용'],['profit','당기순이익','당기순이익(손실)'],
 ['parent','지배기업 소유주지분','지배기업의 소유주지분'],['nci','비지배지분','비지배지분순손익'],
 ['assets','자산총계','Total Assets'],['liab','부채총계','Total Liabilities'],['eq','자본총계','Total Equity'],
 ['cfo','영업활동으로 인한 현금흐름','영업활동현금흐름'],['cash','현금및현금성자산'],
 ['comprehensive','총포괄손익','총포괄이익'],['comprehensiveParent','총포괄이익 중 지배기업'],['comprehensiveNci','총포괄이익 중 비지배지분'],
 ['oci','기타포괄손익','법인세비용차감후기타포괄손익'],
 ['totalSales','총매출액'],['deduct','매출에누리등'],['otherIncome','기타수익'],['otherCost','기타비용'],
 ['financeIncome','금융수익'],['financeCost','금융비용','금융원가'],['affiliate','지분법손익','지분법이익']
]
const clean=s=>s.trim().replace(/\s*\(주[\d, ]+\)$/,'').replace(/\s+/g,' ')
const names=new Map(definitions.flatMap(([k,...labels])=>labels.map(l=>[l,k])))
function numeric(v){
 if(typeof v==='number')return Number.isFinite(v)&&(!Number.isInteger(v)||Number.isSafeInteger(v))?v:null
 if(typeof v!=='string')return null
 const s=v.trim().replace(/^\((.+)\)$/,'-$1')
 if(!/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(s))return null
 return numeric(Number(s.replaceAll(',','')))
}
export function transform(table,config={}){
 const {fields={},defaults={},aliases={},metrics={},exclude={},invert=[],required=['sales','ebit','profit']}=config
 const currency=config.currency??'KRW'
 if(!['USD','KRW'].includes(currency))throw Error('지원하지 않는 통화')
 const specs=new Map(definitions.map(([key,name])=>[key,{name,unit:currency==='USD'?'백만 USD':'억원'}]))
 for(const [key,spec] of Object.entries(metrics)){
  if(specs.has(key)||!spec.name||!spec.unit||!/^\w[\w.-]*$/.test(key))throw Error('추가 지표 정의 확인 '+key)
  specs.set(key,spec)
 }
 for(const k of required)if(!specs.has(k))throw Error('필수 계정 미등록 '+k)
 if(!Array.isArray(invert)||!Array.isArray(required))throw Error('invert와 required는 배열입니다.')
 for(const k of [...invert,...Object.values(aliases)])if(!specs.has(k))throw Error('표준 키 확인 '+k)
 for(const reason of Object.values(exclude))if(typeof reason!=='string'||!reason.trim())throw Error('제외 사유가 필요합니다.')
 const records=[],buckets=new Map()
 for(const [index,row] of table.rows.entries()){
  if(!row||typeof row!=='object'||Array.isArray(row))throw Error('객체 행 필요 '+(index+1))
  const get=k=>fields[k]===null?defaults[k]??'':Object.hasOwn(row,fields[k]??k)?row[fields[k]??k]:table.defaults?.[k]??defaults[k]??''
  const text=k=>String(get(k)??'').trim()
  const label=String(get('label')??''),normalized=clean(label)
  const scope=text('scope'),unit=text('unit')
  const source=text('source'),locator=String(get('locator')||'입력 행 '+(index+1))
  const years=Object.keys(row).filter(k=>/^(?:FY\d{4}|\d{4}년?)$/.test(k))
  if(years.length&&(Object.hasOwn(row,fields.value??'value')||get('year')!==''))throw Error('연도 열과 단일 값 혼용 · '+locator)
  const position=scope+'|'+locator+'|'+label
  const reason=Object.hasOwn(exclude,position)?exclude[position]:''
  const match=[position,scope+'|'+label,label].find(a=>Object.hasOwn(aliases,a))
  const key=match!==undefined?aliases[match]:names.get(normalized)
  const rule=match!==undefined?'지정 규칙 '+match:names.has(normalized)?'공통 사전 '+normalized:'미등록'
  for(const col of years.length?years:[null]){
   const year=String(col??get('year')).trim().replace(/^FY|년$/g,'')
   const raw=col?row[col]:get('value')
   const n=numeric(raw),spec=specs.get(key)
   const factor=spec?.unit==='백만 USD'&&unit==='USD'?1e-6:spec?.unit==='억원'&&Object.hasOwn(money,unit)?money[unit]:unit&&unit===spec?.unit?1:null
   const sign=invert.includes(key)?-1:1
   const issues=[]
   if(!/^\d{4}$/.test(year))issues.push('연도 확인')
   if(!scope)issues.push('범위 누락')
   if(!source)issues.push('출처 누락')
   if(!normalized||!spec)issues.push('미매핑')
   if(n===null)issues.push(raw==null||['','-','—'].includes(String(raw).trim())?'결측':'숫자 형식')
   if(!unit||spec&&factor===null)issues.push('단위 확인')
   const r={reason,index:index+1,year,scope,label,normalized,locator,source,raw,unit,key:key??'',rule,factor,sign,target:spec?.unit??'',value:null,issues}
   if(spec&&!reason){
    const id=JSON.stringify([scope,year,key])
    if(!buckets.has(id))buckets.set(id,[])
    buckets.get(id).push(r)
   }
   if(!reason&&!issues.length)r.value=n*factor*sign
   records.push(r)
  }
 }
 for(const group of buckets.values())if(group.length>1)for(const r of group){r.value=null;r.issues.push('중복 후보')}
 const sections=[]
 for(const scope of new Set(records.map(r=>r.scope))){
  const subset=records.filter(r=>r.scope===scope)
  const years=[...new Set(subset.map(r=>r.year).filter(y=>/^\d{4}$/.test(y)))].sort()
  const cells=new Map(subset.filter(r=>!r.reason&&!r.issues.length).map(r=>[r.year+'/'+r.key,r]))
  const checks=[],missing=[]
  for(const year of years){
   const get=k=>cells.get(year+'/'+k)?.value
   for(const k of required)if(get(k)==null)missing.push(year+'/'+k)
   for(const [name,keys] of [['매출 − 원가 − 매출총이익',['sales','cost','grossProfit']],['매출총이익 − 판관비 − 영업이익',['grossProfit','sga','ebit']],['세전이익 − 법인세 − 순이익',['pretax','tax','profit']],['순이익 − 지배 − 비지배',['profit','parent','nci']],...(get('comprehensive')!=null?[['총포괄이익 − 지배 − 비지배',['comprehensive','comprehensiveParent','comprehensiveNci']]]:[]),['자산 − 부채 − 자본',['assets','liab','eq']]]){
    const values=keys.map(get),gap=values.includes(undefined)?null:values[0]-values[1]-values[2]
    checks.push({year,name,keys,gap,state:gap==null?'미검증':Math.abs(gap)<1e-8?'일치':'불일치'})
   }
   if(get('sales')>0&&get('ebit')!=null)cells.set(year+'/!margin',{year,scope,key:'!margin',target:'%',value:100*get('ebit')/get('sales'),inputs:['ebit','sales']})
  }
  const lines=[...specs].filter(([k])=>required.includes(k)||subset.some(r=>!r.reason&&r.key===k))
  if(years.some(y=>cells.has(y+'/!margin')))lines.splice(lines.findIndex(([k])=>k==='ebit')+1,0,['!margin',{name:'영업이익률',unit:'%'}])
  sections.push({scope,years,cells,lines,checks,missing})
 }
 return {records,sections}
}
