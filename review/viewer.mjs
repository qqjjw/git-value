const $=s=>document.querySelector(s)
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const num=v=>v==null?'—':v.toLocaleString('ko-KR',{maximumFractionDigits:10})
const names=['손익계산서','재무상태표','현금흐름표']
const titles=['원본 보존과 추출','계정 식별','부호와 미공시','단위 환산','교차 대사','검토 자료 생성']
const table=(heads,rows)=>'<div class="scroll"><table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
const options=arr=>arr.map(v=>'<option>'+v+'</option>').join('')
const report=await fetch('004370/report.json',{cache:'no-store'}).then(r=>r.json()).catch(()=>{$('#metrics').textContent='검토 파일을 읽을 수 없습니다. 새로고침하세요.'})
const {records,origin,rules,checks,revision}=report
const db='004370-'+revision
let marks={},tab=0,selected='bs.ppe_net',focusIssue='유형자산 순액',index=1
try{marks=JSON.parse(localStorage.getItem(db)||'{}')}catch{}
const flags=r=>checks.filter(c=>c.keys.includes(r.key)&&c.state==='검토')
const missing=r=>r.values.filter(v=>v.missing).length
const state=k=>marks[k]?.state||'미검토'
const intent=i=>'<p class="intent">'+esc(rules[i].intent)+'</p>'
const badge=s=>s==='승인'?'ok':s==='보류'?'warn':''
function summary(){
 const a=records.filter(r=>state(r.key)==='승인').length,b=records.filter(r=>state(r.key)==='보류').length
 $('#metrics').innerHTML=[['계정 매핑',records.length+'개'],['연도별 값',records.length*10+'칸'],['미공시',records.reduce((n,r)=>n+missing(r),0)+'칸'],['대사 검토',checks.filter(c=>c.state==='검토').length+' / '+checks.length],['승인 / 보류',a+' / '+b]].map(([l,v],i)=>'<div>'+l+'<b class="'+(i===3?'warn':'')+'">'+v+'</b></div>').join('')
 $('#rev').textContent='자료 버전 '+revision.slice(0,12)+'　 /　 미검토 '+(records.length-a-b)+'개'
}
function choose(t){
 tab=t
 document.querySelectorAll('nav button').forEach((b,i)=>b.classList.toggle('active',t===i))
 $('#view').innerHTML=(t===0?'<div class="bar"><select id="stmt" aria-label="재무제표">'+options(['전체 재무제표',...names])+'</select><select id="filter" aria-label="상태">'+options(['전체 상태','대사 검토','미공시','미검토','보류','승인'])+'</select><input type="search" id="q" placeholder="원문, 한글명, 표준 키 검색"><span id="count"></span></div>':'<p>'+(t===1?'검토 우선순위는 표시 정밀도에 기반합니다. 차이를 원천 오류로 확정하지 않습니다.':'실행 파일의 첫 @intent 주석을 그대로 표시합니다. 주석이 없으면 빌드가 실패합니다.')+'</p>')+'<div class="layout"><aside></aside><article></article></div>'
 if(!t)$('#q').oninput=$('#stmt').onchange=$('#filter').onchange=draw
 draw()
}
function draw(){
 summary()
 const nav=$('aside'),out=$('article')
 if(tab===0){
  const stmt=$('#stmt').selectedIndex-1,filter=$('#filter').value,q=$('#q').value.toLowerCase().trim()
  const list=records.filter(r=>(stmt<0||origin[stmt].id===r.id)&&[r.label,r.name,r.key].join(' ').toLowerCase().includes(q)&&(filter==='전체 상태'||state(r.key)===filter||filter==='대사 검토'&&flags(r).length||filter==='미공시'&&missing(r)))
  $('#count').textContent=list.length+'개'
  if(!list.some(r=>r.key===selected))selected=list[0]?.key
  nav.innerHTML=list.map(r=>'<button class="'+(r.key===selected?'chosen':'')+'" data-key="'+esc(r.key)+'"><em class="'+badge(state(r.key))+'">'+state(r.key)+'</em><b>'+esc(r.name)+'</b> <span class="warn">'+(flags(r).length?'대사 '+flags(r).length+' ':'')+(missing(r)?'미공시 '+missing(r):'')+'</span><small>'+esc(r.key)+'　'+esc(r.label)+'</small></button>').join('')
  const r=list.find(r=>r.key===selected)
  if(!r){out.textContent='해당 계정이 없습니다.';return}
  const o=origin.find(s=>s.id===r.id),note=flags(r)
  out.innerHTML='<small>'+names[origin.indexOf(o)]+'　 /　 원천 표 '+r.row+'행　 /　 <a target="_blank" rel="noreferrer" href="'+esc(o.url)+'">Alpha Spread 원문 ↗</a></small><h2>'+esc(r.label)+' → '+esc(r.name)+'</h2><code>'+esc(r.key)+'</code>　'+esc(r.unit)+
   (note.length?'<p class="note">'+esc(note[0].name)+' 관련 검토 '+note.length+'건　<button id="jump">대사식 확인 →</button></p>':'')+
   table(['회계연도','원문','부호 적용','기호','환산 배수','결과 ('+r.unit+')','구분'],r.values.map(v=>[v.year,esc(v.display),esc(v.signed??'—'),esc(v.suffix||'—'),num(v.factor),'<strong>'+num(v.value)+'</strong>',v.missing?'미공시':v.suffix?'축약':'표시값']))+
   '<div class="decision"><input id="memo" placeholder="검토 근거 또는 보류 사유" value="'+esc(marks[r.key]?.memo||'')+'"><button class="primary" data-state="승인">10년 매핑 승인</button><button data-state="보류">보류</button><button data-state="미검토">취소</button></div><p id="hint">'+state(r.key)+'　판정은 계정 매핑에만 적용되며 대사 경고는 유지됩니다.</p>'+
   '<details open><summary>코드 상단 주석 / 부호와 단위</summary>'+intent(2)+intent(3)+'</details><details><summary>매핑 의도와 원본 해시</summary>'+intent(1)+'<code>HTML SHA-256　'+esc(o.sha256)+'</code></details>'
  if(note.length)$('#jump').onclick=()=>{focusIssue=note[0].name;choose(1)}
  out.querySelectorAll('[data-state]').forEach(b=>b.onclick=()=>{
   const memo=$('#memo').value.trim()
   if(b.dataset.state==='보류'&&!memo){$('#hint').textContent='보류 사유를 적어주세요.';return}
   marks[r.key]={state:b.dataset.state,memo,time:new Date().toISOString()}
   persist();draw()
  })
 }else if(tab===1){
  const grouped=[...new Set(checks.map(c=>c.name))].map(name=>({name,n:checks.filter(c=>c.name===name&&c.state==='검토').length})).sort((a,b)=>b.n-a.n)
  nav.innerHTML=grouped.map(g=>'<button data-check="'+esc(g.name)+'" class="'+(g.name===focusIssue?'chosen':'')+'"><em class="'+(g.n?'warn':'')+'">검토 '+g.n+'건</em>'+esc(g.name)+'</button>').join('')
  const set=checks.filter(c=>c.name===focusIssue),keys=set[0].keys
  out.innerHTML='<h2>'+esc(focusIssue)+'</h2><p>첫 항목에서 나머지 항목을 차례로 뺀 값이 차이입니다. 단위는 억원입니다.</p><div class="ref">'+keys.map(k=>'<button data-link="'+k+'">'+k+' ↗</button>').join('')+'</div><p>'+keys.map(k=>esc(records.find(r=>r.key===k).name)).join(' − ')+'</p>'+
  table(['연도',...keys.map((k,i)=>'항목 '+(i+1)),'차이','허용 폭','판정'],set.map(c=>[c.year,...c.values.map(num),num(c.gap),num(c.tolerance),'<b class="'+(c.state==='검토'?'warn':'')+'">'+c.state+'</b>']))+intent(4)
  out.querySelectorAll('[data-link]').forEach(b=>b.onclick=()=>{selected=b.dataset.link;choose(0)})
 }else{
  nav.innerHTML=rules.map((r,i)=>'<button class="'+(index===i?'chosen':'')+'" data-index="'+i+'">'+(i+1)+'　'+titles[i]+'<small>'+esc(r.file)+'</small></button>').join('')
  const r=rules[index]
  out.innerHTML='<h2>'+titles[index]+'</h2>'+intent(index)+'<a href="'+esc(r.file)+'">실행 파일 보기 ↗</a><pre>'+esc(r.code)+'</pre><code>SHA-256　'+r.hash+'</code>'
 }
 const active=nav.querySelector('.chosen')
 if(active&&(active.offsetTop<nav.scrollTop||active.offsetTop+active.offsetHeight>nav.scrollTop+nav.clientHeight))nav.scrollTop=active.offsetTop
 nav.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(!tab)selected=b.dataset.key
  else if(tab===1)focusIssue=b.dataset.check
  else index=Number(b.dataset.index)
  draw()
 }
}
function persist(){try{localStorage.setItem(db,JSON.stringify(marks))}catch{alert('브라우저 저장 불가. 판정 저장 버튼으로 내보내세요.')}}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>choose(+b.dataset.tab))
$('#save').onclick=()=>{
 const a=document.createElement('a')
 a.download='004370-review.json';a.href=URL.createObjectURL(new Blob([JSON.stringify({revision,marks},null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('#restore').onchange=async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file)return
 try{
  const data=JSON.parse(await file.text())
  if(data.revision!==revision||!Object.entries(data.marks).every(([k,v])=>records.some(r=>r.key===k)&&['미검토','승인','보류'].includes(v.state)&&typeof v.memo==='string'))throw Error()
  if(confirm('현재 판정을 저장 파일의 기록으로 교체할까요?')){marks=data.marks;persist();draw()}
 }catch{alert('동일한 자료 버전의 판정 기록이 필요합니다.')}
}
choose(0)
