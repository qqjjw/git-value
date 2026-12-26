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
 <nav><a href="../${c}/">보고서와 가정 ↗</a><a href="../${link}">원장 검토 ↗</a></nav></div>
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
 <textarea id="note" rows="3" aria-label="개인 검토 메모" placeholder="어떤 근거로 이 기업을 지켜보나? 어떤 수치가 나오면 판단을 바꿀까?"></textarea>
 <div class="heading"><small id="status" role="status">메모는 이 브라우저에만 자동 저장됩니다. 비교 기준은 직접 저장합니다.</small>
 <button id="pin">현재 수치를 비교 기준으로 저장</button></div></div>`
 $('changes').textContent=changes(c,r,saved)
 $('note').value=saved.note??''
 $('note').oninput=()=>{$('status').textContent=put(c,{...get(c),note:$('note').value})?'이 브라우저에 메모 저장됨':'저장 실패 · 메모를 복사해 보관하세요.'}
 $('pin').onclick=()=>{
  if(get(c).base&&!confirm('이전 비교 기준을 현재 수치로 교체할까요?'))return
  if(put(c,{base:r,date:new Date().toLocaleDateString('ko-KR'),note:$('note').value})){
   list();$('changes').textContent=changes(c,r,get(c))
  }else $('status').textContent='저장 실패'
 }
}
async function start(){
 const results=await Promise.allSettled(Object.keys(firms).map(async c=>{
  const res=await fetch(c+'.json',{cache:'no-cache'})
  if(!res.ok)throw Error(c)
  const r=await res.json()
  if(r.code!==c)throw Error(c)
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
