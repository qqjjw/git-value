import {brief} from './committee.mjs'
import {assess,metricNames,errorsOf,logOf} from './review.mjs'
const firms={
 nongshim:['농심','004370','2025.12.30','nongshim/#sources','영업현금 − 유형·무형자산 취득','단기금융상품 전액을 현금으로 인정했다. 영업에 묶인 자금은 얼마인가? 농심 보고서에서 인정률을 낮춰 비교한다.'],
 ottogi:['오뚜기','007310','2025.12.30','ottogi/#ledger','Alpha Spread 표시 FCF · 반올림','운전자본 유출은 일시적인가? 재고와 매출채권 회수를 확인한다. 주식 수와 재무상태표는 반올림 값이며 단기투자는 제외했다.'],
 cprt:['Copart','CPRT','2026.12.24','cprt/audit.html','영업현금 − 유형자산 취득 · 인수 제외','ACV 인수 대금은 실적 FCF에서 빠져 있다. 인수 후에도 부지 투자와 현금 회수가 양립하는지 확인한다.'],
 chrw:['C.H. Robinson','CHRW','2026.12.24','chrw/audit.html','영업현금 − 설비·소프트웨어 투자','RXO 인수와 12월 회사채 발행 전 독립 사업 기준이다. 합병 후 순차입금과 희석을 반영할 때도 같은 가격을 지지하는가?']
}
const $=id=>document.getElementById(id)
const num=(n,d=0)=>n.toLocaleString('ko-KR',{maximumFractionDigits:d,minimumFractionDigits:d})
const pct=n=>Number.isFinite(n)?num(n*100,1)+'%':'—'
const money=(c,n)=>!Number.isFinite(n)?'—':firms[c][1].startsWith('0')?'₩'+num(n):'$'+num(n,2)
const key=c=>'vr.desk.1.'+c
function get(c){
 try{return JSON.parse(localStorage.getItem(key(c)))??{}}catch{return {}}
}
function put(c,data){
 try{localStorage.setItem(key(c),JSON.stringify(data));return true}catch{return false}
}
const rows={}
const titles=['기업 · 주가 기준일','FCF 흑자','기준가','주당가치','안전마진','WACC +1%p','역산 성장률']
const diff=(a,b)=>JSON.stringify(a)!==JSON.stringify(b)
const target=$('target')
target.innerHTML=[0,10,15,20,25,30,35,40,50].map(n=>'<option value="'+n+'">'+n+'%</option>').join('')
target.value=get('setting').target??25
const selected=()=>Object.hasOwn(rows,location.hash.slice(1))?location.hash.slice(1):Object.keys(rows)[0]
function list(){
 inbox()
 const all=Object.keys(rows),pass=all.filter(c=>rows[c].price>0&&rows[c].quote<=rows[c].price*(1-target.value/100))
 const updated=all.filter(c=>get(c).base&&diff(get(c).base,rows[c]))
 $('summary').textContent='안전마진 '+target.value+'% 충족 '+pass.length+' / '+all.length+'곳'+(pass.length?' · '+pass.map(c=>firms[c][0]).join(', '):'')+'　│　'+(updated.length?'재검토 · '+updated.map(c=>firms[c][0]).join(', '):'저장한 기준 대비 변경 없음')
 if(!all.some(c=>get(c).base))$('summary').textContent=$('summary').textContent.split('│')[0]+'│　비교 기준 미저장'
 $('companies').innerHTML='<div class="row">'+titles.map(t=>'<span>'+t+'</span>').join('')+'</div>'+
 Object.entries(rows).map(([c,r])=>{
  const [name,,date]=firms[c],saved=get(c).base
  const changed=saved&&diff(r,saved),mos=1-r.quote/r.price
  const fields=[r.history.filter(([,f])=>f>0).length+' / 5년',money(c,r.quote),money(c,r.price),
   '<strong class="'+(mos<0?'bad':mos>=target.value/100?'good':'')+'">'+(r.price>0?pct(mos):'—')+'</strong>',
   money(c,r.stress),pct(r.reverse)]
  return '<button class="row" data-code="'+c+'" aria-pressed="'+(selected()===c)+'"><span><b>'+name+'</b><small>'+date+' · '+(changed?'<em>변경됨</em>':saved?'기준 저장됨':'미기록')+'</small></span>'+
    fields.map((v,i)=>'<span><i>'+titles[i+1]+'</i>'+v+'</span>').join('')+'</button>'
 }).join('')
}
function changes(c,r,s){
 if(!s.base)return '저장된 비교 기준이 없습니다.'
 const a=s.base,report=[]
 for(const [k,label] of [['quote','기준가'],['price','기본 가치'],['stress','할인율 충격 가치']]){
  if(a[k]!==r[k])report.push(label+' '+money(c,a[k])+' → '+money(c,r[k]))
 }
 for(const [year,fcf] of r.history){
  const prior=a.history.find(row=>row[0]===year)
  if(!prior||prior[1]!==fcf)report.push(year+' FCF (백만 현지통화) '+(prior?num(prior[1],1):'신규')+' → '+num(fcf,1))
 }
 for(const k of ['forecast','version','sourceHash'])if(diff(a[k],r[k]))report.push(({history:'실적',forecast:'추정',version:'엔진 버전',sourceHash:'원천 파일'})[k]+' 변경')
 for(const k of new Set([...Object.keys(a.inputs),...Object.keys(r.inputs)])){
  if(k!=='quote'&&diff(a.inputs[k],r.inputs[k]))report.push(k+' '+a.inputs[k]+' → '+r.inputs[k])
 }
 return s.date+' 기준 · '+(report.join(' / ')||(diff(a,r)?'계산 결과 변경':'비교 데이터 동일'))
}
function render(){
 list()
 const c=selected(),r=rows[c],saved=get(c)
 const [name,ticker,,link,definition,warning]=firms[c]
 const kr=ticker.startsWith('0'),units=kr?'억원':'백만 USD',scale=kr?100:1
 const max=Math.max(...r.history.map(([,f])=>Math.abs(f)),1)
 const cap=r.price*(1-target.value/100)
 const normalized=c!=='nongshim'
 $('detail').innerHTML=`
 <div class="line"><h2>${name} <small>${ticker} · DCF v${r.version}</small></h2>
 <nav>${c==='nongshim'?'<a href="../nongshim/#depth">농심 심층 분석 ↗</a>':''}<a href="../${c}/">보고서와 가정 ↗</a><a href="../${link}">원장 검토 ↗</a></nav></div>
 ${brief(c,r,saved,+target.value,firms[c][2],v=>money(c,v),pct)}
 ${impact(c,r,saved)}
 <div class="grid"><div>
 <h3>01　투자 후 현금이 남았나?</h3>
 <small>${definition} · ${units}</small>
 <table aria-label="과거 잉여현금"><tbody>${r.history.map(([year,f])=>`<tr><td>FY${year}</td><td><div class="track"><b class="${f<0?'neg':''}" style="${f<0?'right':'left'}:50%;width:${50*Math.abs(f)/max}%"></b></div></td><td>${num(f/scale,1)}</td></tr>`).join('')}</tbody></table>
 <h3>02　어떤 현금흐름을 가정했나?</h3>
 <small>${normalized?'최근 영업마진 유지 · 매출 성장률 '+pct(r.inputs.rate/100):'제품·지역별 추정 · 라면 물량 성장률 '+pct(r.inputs.volume)} · ${units}</small>
 <table><thead><tr><th>추정</th><th>매출</th><th>FCFF</th></tr></thead>
 <tbody>${r.forecast.map(([y,s,f])=>`<tr><td>${y}</td><td>${num(s/scale,1)}</td><td>${num(f/scale,1)}</td></tr>`).join('')}</tbody></table>
 <small>과거 FCF와 추정 FCFF는 산식이 다릅니다. FCFF는 세후영업이익에서 순투자를 뺀 금액입니다.</small></div>
 <div><h3>03　어느 가격까지 여유가 있나?</h3>
 <p>안전마진 ${target.value}% 적용 가격 <b id="limit">${money(c,cap)}</b><br>기준가가 이 가격보다 ${money(c,Math.abs(r.quote-cap))} ${r.quote>cap?'높습니다.':'낮거나 같습니다.'}</p>
 <small>WACC ${pct(r.w)} · 영구성장률 ${pct(r.g)} · 잔존가치 비중 ${pct(r.terminal)}</small>
 <h3>04　가격에 반영된 기대는?</h3>
 <p>기준가를 설명하는 3년간 FCFF 연성장률 <b>${pct(r.reverse)}</b></p>
 <small>${normalized?'정상화 추정 FCFF':'마지막 실적 FCFF'}에서 출발해 3년 뒤 즉시 영구성장으로 넘어가는 역산입니다. 기본 DCF에는 4년 전환기가 있습니다.</small>
 <div class="callout"><b>먼저 확인할 것</b><br>${warning}</div>
 <a href="${c}.json">계산 입력과 결과</a> · <a href="snapshot.mjs">비교표 생성 규칙</a></div></div>
 <div id="record"><b>내 판단과 재검토 조건</b><p id="changes"></p>
 <div class="rules">
 <label>검토 시간 <input type="number" min="1" step="1" id="minutes" placeholder="선택"> 분</label>
 <label>판단 <select id="decision"><option>관찰</option><option>추가 조사</option><option>매수 검토</option><option>보류</option><option>제외</option></select></label>
 <label>반증 조건 <select id="metric"><option value="">미설정</option>${Object.entries(metricNames).map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('')}</select></label>
 <label><input type="number" id="threshold" step="any" aria-label="반증 기준"> 미만</label>
 </div><small id="observed"></small>
 <label>다음 검토일 <input id="due" type="date"></label>
 <div class="arguments">
 <label>내 가설을 지지하는 근거<textarea id="reason" rows="3" placeholder="문서와 계정 또는 지표를 기록하세요"></textarea></label>
 <label>가장 강한 반론<textarea id="counter" rows="3" placeholder="어떤 증거가 나오면 판단을 바꿀까요?"></textarea></label>
 </div><small>근거·반론·검토일은 판단 저장 시 반영됩니다. 매수 검토 시 세 항목과 수치 조건 중 빠진 내용은 다시 표시합니다.</small>
 <textarea id="note" rows="3" aria-label="개인 검토 메모" placeholder="어떤 근거로 이 기업을 지켜보나? 어떤 수치가 나오면 판단을 바꿀까?"></textarea>
 <div class="heading"><small id="status" role="status">메모는 이 브라우저에만 자동 저장됩니다. 비교 기준은 직접 저장합니다.</small>
 <button id="pin">판단과 비교 기준 저장</button></div>
 <h3 id="past"></h3><small id="bias"></small><div id="history"></div></div>`
 $('lastDecision').textContent=saved.base?(saved.decision||'미분류')+' · '+saved.date+(saved.due?' · 재검토 '+saved.due:''):'없음'
 $('jumpRecord').onclick=e=>{e.preventDefault();$('record').scrollIntoView()}
 $('printRecord').textContent=describeEntry(logOf(saved).at(-1)??{})
 $('print').onclick=()=>window.print()
 $('changes').textContent=changes(c,r,saved)
 $('note').value=saved.note??''
 $('note').oninput=()=>{$('status').textContent=put(c,{...get(c),note:$('note').value})?'이 브라우저에 메모 저장됨':'저장 실패 · 메모를 복사해 보관하세요.'}
 record(c,r)
}
function inbox(){
 const work=Object.entries(rows).map(([c,r])=>({c,...assess(r,get(c),+target.value)}))
  .filter(x=>x.messages.length).sort((a,b)=>a.messages[0].priority-b.messages[0].priority)
 $('queue').innerHTML=work.map(({c,messages})=>`<button data-open="${c}"><b>${firms[c][0]}</b>
 <span>${messages[0].text}${messages.length>1?' 외 '+(messages.length-1)+'건':''}</span><strong>검토 ↘</strong></button>`).join('')||
 '<p>불러온 자료에서 새로 검토할 조건이 없습니다.</p>'
 $('count').textContent=work.length+'곳'
 let minutes=0,changed=0,timed=0,total=0
 for(const c of Object.keys(rows)){
  const log=logOf(get(c))
  log.forEach((e,i)=>{
   if(!e.decision)return
   total++
   if(!Number.isFinite(e.minutes)||e.minutes<=0)return
   minutes+=e.minutes
   timed++
   if(i&&log[i-1].decision&&log[i-1].decision!==e.decision)changed++
  })
 }
 $('effort').textContent='판단 기록 '+total+'건 · 시간 입력 '+timed+'건 · 총 '+minutes+'분 · 시간 입력 건 중 판단 변경 '+changed+'회'
 const errors=Object.entries(rows).flatMap(([c,r])=>errorsOf(logOf(get(c)),r))
 $('score').textContent=errors.length?'1년 매출 추정 오차 · '+errors.length+'건 · 평균 편향 '+pct(errors.reduce((v,e)=>v+e.error,0)/errors.length)+' · 평균 절대오차 '+pct(errors.reduce((v,e)=>v+Math.abs(e.error),0)/errors.length):'1년 매출 추정 오차 · 저장 후 같은 결산월의 후속 실적이 필요합니다.'
}
function impact(c,r,s){
 const a=assess(r,s,+target.value)
 const span=a.high-a.low||1
 const position=p=>100*(p-a.low)/span
 return `<div class="impact" id="impact"><div class="heading"><h3>판단에 영향을 주는 가정</h3>
 <b>${money(c,a.low)} ~ ${money(c,a.high)}</b></div>
 <p>${a.messages.map(m=>m.text).join(' · ')||'추가 검토 신호 없음'}</p>
 <small>기본값에서 한 항목씩 바꾼 주당가치 범위입니다. 확률 구간이 아닙니다. 세로선은 기본값, 주황색은 요구 안전마진 충족 여부가 달라지는 항목입니다.</small>
 ${r.impacts.map(t=>t.invalid?'<p>'+t.label+' · 산출 불가</p>':`<div class="factor ${a.switchers.includes(t)?'cross':''}">
 <span>${t.label}</span><div class="rail"><i style="left:${position(t.low)}%;width:${position(t.high)-position(t.low)}%"></i><u style="left:${position(r.price)}%"></u></div>
 <b>${money(c,t.low)} ~ ${money(c,t.high)}</b><span>${a.switchers.includes(t)?'조건 변동 · ':''}${pct(t.swing)}</span></div>`).join('')}
 <small>오른쪽 수치는 기본값 대비 최대 변동률입니다. 변동 폭은 시험 범위에 따라 달라집니다. <a href="snapshot.mjs">산식 확인</a></small></div>`
}
function describeEntry(e){
 return [e.reason&&'근거 · '+e.reason,e.counter&&'반론 · '+e.counter,e.due&&'재검토 · '+e.due].filter(Boolean).join('\n')
}
function journal(c,r){
 const s=get(c),log=logOf(s)
 $('history').replaceChildren()
 for(const e of [...log].reverse()){
  const block=document.createElement('details'),title=document.createElement('summary'),body=document.createElement('p')
  title.textContent=e.date+' · '+(e.decision||'기준 저장')+' · '+money(c,e.base.price)+(e.minutes?' · '+e.minutes+'분':'')
  body.textContent='기준가 '+money(c,e.base.quote)+' · WACC '+pct(e.base.w)+' · 요구 안전마진 '+(e.margin??'—')+'%'+
   (e.rule?' · '+metricNames[e.rule.metric]+' < '+e.rule.limit:'')+'\n'+(e.legacy?'이전 기준 · 메모 시점 미확인\n':'')+(e.note||'메모 없음')
  body.textContent+='\n'+describeEntry(e)
  if(e.base.cases)body.textContent+='\n당시 하방 / 기본 / 상방　'+e.base.cases.map(t=>money(c,t?.price)).join(' / ')
  block.append(title,body)
  $('history').append(block)
 }
 $('past').textContent='판단 이력 '+log.length+'건'
 $('bias').textContent=errorsOf(log,r).map(e=>e.period+' 매출 오차 '+pct(e.error)).join(' · ')||'검증 가능한 후속 실적 없음'
}
function record(c,r){
 const s=get(c)
 for(const id of ['reason','counter','due'])$(id).value=s[id]??''
 $('metric').value=s.rule?.metric??''
 $('threshold').value=s.rule?.limit??''
 $('decision').value=s.decision??'관찰'
 const describe=()=>{
  const metric=$('metric').value
  $('threshold').disabled=!metric
  $('observed').textContent=metric?'현재 값 '+num(assess(r,s,+target.value).metrics[metric],2)+' · 기준 미만이면 재검토':'수치 조건을 선택하면 보고서 갱신 시 다시 검사합니다.'
 }
 $('metric').onchange=describe
 describe()
 journal(c,r)
 $('pin').onclick=()=>{
  const metric=$('metric').value,limit=$('threshold').valueAsNumber
  if(metric&&(!Number.isFinite(limit)||(metric==='positive'&&(!Number.isInteger(limit)||limit<0||limit>5)))){
   $('status').textContent='기준값을 확인하세요. 흑자 횟수는 0~5의 정수입니다.';return
  }
  const minutes=$('minutes').valueAsNumber
  if(!$('minutes').checkValidity()){$('status').textContent='검토 시간은 1분 이상 정수로 입력하세요.';return}
  const entry={reason:$('reason').value.trim(),counter:$('counter').value.trim(),due:$('due').value,minutes:Number.isFinite(minutes)?minutes:null,date:new Date().toLocaleString('ko-KR'),base:r,note:$('note').value,margin:+target.value,
   decision:$('decision').value,rule:metric?{metric,limit}:null}
  if(!put(c,{...entry,log:[...logOf(get(c)),entry]})){
   $('status').textContent='저장 실패 · 브라우저 저장 공간을 확인하세요.';return
  }
  render()
  $('status').textContent='판단 이력에 추가했습니다. 다음 비교 기준으로 사용합니다.'
 }
}
async function start(){
 const results=await Promise.allSettled(Object.keys(firms).map(async c=>{
  const res=await fetch(c+'.json',{cache:'no-cache'})
  if(!res.ok)throw Error(c)
  const r=await res.json()
  if(r.code!==c||r.cases?.length!==3||r.bridge?.length!==4||!r.impacts?.length||!r.actual)throw Error(c)
  return r
 }))
 const failed=[]
 results.forEach((result,i)=>{
  if(result.status==='fulfilled')rows[result.value.code]=result.value
  else failed.push(Object.values(firms)[i][0])
 })
 if(failed.length)$('companies').insertAdjacentHTML('beforebegin','<em>자료 로드 실패 · '+failed.join(', ')+'</em>')
 if(!Object.keys(rows).length){$('companies').textContent='아래 목차에서 보고서를 열 수 있습니다.';return}
 render()
 $('queue').onclick=e=>{
  const c=e.target.closest('button')?.dataset.open
  if(c){
   history.replaceState(null,'','#'+c)
   render()
   $('detail').scrollIntoView()
  }
 }
 $('companies').onclick=e=>{
  const c=e.target.closest('button')?.dataset.code
  if(!c)return
  history.replaceState(null,'','#'+c)
  render()
  if(innerWidth<=740)$('detail').scrollIntoView()
  else $('companies').querySelector('[aria-pressed=true]').focus({preventScroll:true})
 }
 target.onchange=()=>{put('setting',{target:target.value});render()}
 addEventListener('hashchange',()=>{if(location.hash!=='#catalog')render()})
}
start()

const ids=Object.keys(firms)
$('export').onclick=()=>{
 const records=Object.fromEntries(ids.map(c=>[c,get(c)]))
 const blob=new Blob([JSON.stringify({format:'value-record/1',records,target:target.value})],{type:'application/json'})
 const link=document.createElement('a')
 link.href=URL.createObjectURL(blob)
 link.download='personal-reviews-'+new Date().toISOString().slice(0,10)+'.json'
 link.click()
 setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
$('restore').onclick=()=>$('backup').click()
function validEntry(e){
 if(!e||typeof e!=='object'||Array.isArray(e))return false
 if([e.reason,e.counter,e.due].some(v=>v!=null&&typeof v!=='string'))return false
 if(e.base?.cases&&!Array.isArray(e.base.cases))return false
 if(e.rule&&(!Object.hasOwn(metricNames,e.rule.metric)||!Number.isFinite(e.rule.limit)))return false
 const b=e.base
 return !b||(Number.isFinite(b.price)&&Number.isFinite(b.quote)&&b.inputs&&
 Array.isArray(b.history)&&b.history.every(Array.isArray)&&Array.isArray(b.forecast)&&b.forecast.every(Array.isArray))
}
$('backup').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 e.target.value=''
 try{
  const data=JSON.parse(await file.text())
  if(data.format!=='value-record/1'||![...target.options].some(o=>o.value===data.target))throw Error()
  for(const c of ids){
   const s=data.records[c]
   if(!validEntry(s)||!Array.isArray(logOf(s))||!logOf(s).every(v=>validEntry(v)&&v.base))throw Error()
  }
  if(!confirm('현재 네 기업의 기록과 요구 안전마진을 백업 내용으로 교체할까요?'))return
  const changed=[]
  try{
   for(const c of [...ids,'setting']){
    const previous=get(c)
    if(!put(c,c==='setting'?{target:data.target}:data.records[c]))throw Error()
    changed.push([c,previous])
   }
  }catch(err){
   for(const [c,prev] of changed.reverse())put(c,prev)
   throw err
  }
  target.value=data.target
  render()
  $('feedback').textContent='백업을 복원했습니다.'
 }catch{$('feedback').textContent='복원 실패 · 백업 형식과 브라우저 저장 공간을 확인하세요.'}
}
