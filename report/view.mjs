const $=id=>document.getElementById(id)
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const num=v=>v==null?'—':v!==0&&Math.abs(v)<.0001?String(v):v.toLocaleString('ko-KR',{maximumFractionDigits:4})
const table=(head,rows)=>'<div class="scroll"><table><thead><tr>'+head.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
function download(name,obj){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}))
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
let input,config,model
$('intent').textContent=intent
$('code').textContent=transformText
$('print').onclick=()=>window.print()
$('sample').innerHTML=bundles.map((s,i)=>'<option value="'+i+'">'+esc(s.name)+'</option>').join('')
function open(data){
 input=data
 $('config').value=JSON.stringify(input.config??{},null,2)
 render()
}
$('sample').onchange=()=>open(bundles[Number($('sample').value)])
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 e.target.value='';$('sample').selectedIndex=-1
 open({name:f.name,text:await f.text()})
}
$('apply').onclick=render
$('config').oninput=()=>{$('output').innerHTML='';$('error').textContent='규칙 변경 중 · 적용 후 보고서를 확인하세요.'}
$('rules').onclick=()=>{try{download('mapping.json',JSON.parse($('config').value))}catch(e){$('error').textContent=e.message}}
$('rulefile').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 $('config').value=await f.text();e.target.value='';render()
}
function render(){
 $('output').innerHTML='';$('error').textContent=''
 try{
  config=JSON.parse($('config').value)
  model=transform(parse(input.text),config)
  const {records,sections}=model
  const count=records.filter(r=>r.issues.length).length
  const checks=sections.flatMap(s=>s.checks)
  const failed=checks.filter(c=>c.state==='불일치').length
  const missing=sections.reduce((n,s)=>n+s.missing.length,0)
  const stats=[['반영 / 전체',(records.length-count)+' / '+records.length],['검토할 값',count],['필수값 부재',missing],['대사 불일치',failed],['대사 미검증',checks.filter(c=>c.state==='미검증').length]]
  let out='<h1>'+esc(input.name)+'</h1><div id="summary">'+stats.map(([l,n])=>'<div>'+l+'<b>'+n+'</b></div>').join('')+'</div>'+
   (config.invert?.length?'<p><b>비용 부호 반전</b>　'+esc(config.invert.join(' · '))+'</p>':'')+
   '<p>점선 숫자로 원본과 계산식을 확인하세요. —는 계산에 사용할 값이 없다는 뜻입니다. 자동 대사는 원문 확인이나 사용자 승인을 대신하지 않습니다.</p>'
  for(const [i,s] of sections.entries()){
   out+='<h2>'+esc(s.scope||'범위 미지정')+'　/　연간 실적</h2>'
   out+=table(['계정',...s.years,'단위'],s.lines.map(([k,spec])=>[esc(spec.name),...s.years.map(y=>{
    const cell=s.cells.get(y+'/'+k)
    return '<button class="num" data-section="'+i+'" data-key="'+esc(k)+'" data-year="'+y+'">'+num(cell?.value)+'</button>'
   }),esc(spec.unit)]))
   if(s.missing.length)out+='<p class="bad">필수값 부재　'+esc(s.missing.join(' · '))+'</p>'
   out+='<details '+(s.checks.some(c=>c.state==='불일치')?'open':'')+'><summary>재무제표 대사 · 차이 단위 억원</summary>'+table(['연도','검증식','차이','결과'],s.checks.map(c=>[c.year,c.name,c.gap==null?'—':Number(c.gap.toPrecision(7)),c.state]))+'</details>'
  }
  $('output').innerHTML=out+'<div id="audit"><h2>입력 감사　/　검토 필요 항목 우선</h2><div class="row"><select id="filter"><option value="issue">검토 필요</option><option value="all">전체</option><option value="ok">반영</option></select><input type="search" id="query" placeholder="연도 · 원문명 · 표준 키"><button id="export">근거 JSON ↓</button><span id="total"></span></div><div id="ledger"></div></div>'
  $('filter').value=count?'issue':'all'
  $('filter').onchange=$('query').oninput=ledger
  $('export').onclick=()=>download('evidence.json',{name:input.name,config,intent,code:transformText,records,checks,missing:sections.map(s=>[s.scope,s.missing])})
  ledger()
 }catch(e){$('error').textContent='보고서 중지 · '+e.message;$('setup').open=true}
}
function ledger(){
 const q=$('query').value.toLowerCase(),filter=$('filter').value
 const rows=[]
 model.records.forEach((r,i)=>{
  if(filter!=='all'&&(filter==='issue')!==!!r.issues.length)return
  if(![r.year,r.scope,r.label,r.key,r.locator,...r.issues].join(' ').toLowerCase().includes(q))return
  rows.push(['<button class="num" data-index="'+i+'">'+esc(r.issues.join(' · ')||'반영')+'</button>',...[
   r.scope,r.year,r.label,r.key||'—',r.raw,r.unit,num(r.value),r.target,r.locator].map(esc)])
 })
 $('total').textContent=rows.length+'건'
 $('ledger').innerHTML=table(['상태','범위','연도','원문명','표준 키','원본','단위','환산값','단위','위치'],rows)
}
function show(list,description){
 const d=$('drawer')
 const choices=[...definitions.map(([k,label])=>[k,label]),...Object.entries(config.metrics??{}).map(([k,v])=>[k,v.name])]
 const options=choices.map(([k,label])=>'<option value="'+esc(k)+'">'+esc(label+' · '+k)+'</option>').join('')
 const selectors=new Map()
 function choose(r){
  const ruleKey=r.scope+'|'+r.locator+'|'+r.label
  if(selectors.has(ruleKey))return ''
  const id=selectors.size
  selectors.set(ruleKey,id)
  return '<div class="row"><select data-assign="'+id+'" aria-label="표준 계정 선택"><option value="">표준 계정 선택</option><option value="!reset">개별 지정 해제</option>'+options+'</select><button data-bind="'+id+'">이 위치에 적용</button></div>'
 }
 d.innerHTML='<button id="close">닫기 ×</button><h2>'+esc(description)+'</h2>'+(!list.length?'<p>해당 표준 계정에 연결된 입력이 없습니다.</p>':'')+list.map(r=>{
  const src=/^https?:\/\//i.test(r.source)?'<a rel="noreferrer" target="_blank" href="'+esc(r.source)+'">원문 열기 ↗</a>':esc(r.source)
  return '<article><b>'+esc(r.scope+' · '+r.year+' · '+r.label)+'</b><p>'+esc(r.locator)+' · 입력 행 '+r.index+'　'+src+'</p><p>앞 행　'+esc(model.records.find(t=>t.index===r.index-1&&t.year===r.year)?.label??'—')+'</p><p>정리 후　'+esc(r.normalized)+'<br>'+esc(r.rule)+' → '+esc(r.key||'미매핑')+'</p><p>'+esc(r.raw)+' '+esc(r.unit)+' × '+(r.factor??'—')+(r.sign===-1?' × (−1, 부호 규칙)':'')+' → '+(r.value??'—')+' '+esc(r.target)+'</p><p class="bad">'+esc(r.issues.join(' · '))+'</p><small>개별 규칙 키　'+esc(r.scope+'|'+r.locator+'|'+r.label)+'</small>'+choose(r)+'</article>'
 }).join('')+'<h2>전처리 의도</h2><p>'+esc(intent)+'</p>'
 d.onclick=e=>{
  const id=e.target.dataset.bind
  if(id===undefined)return
  const k=d.querySelector('[data-assign="'+id+'"]').value
  if(!k)return
  const alias=[...selectors.keys()][Number(id)]
  config.aliases??={}
  if(k==='!reset')delete config.aliases[alias]
  else config.aliases[alias]=k
  $('config').value=JSON.stringify(config,null,2)
  d.close()
  render()
  $('error').textContent='매핑 변경 적용 · 같은 범위, 위치, 원문명의 모든 연도에 적용됩니다. 재사용하려면 규칙 저장을 누르세요.'
 }
 $('close').onclick=()=>d.close();d.showModal();d.scrollTop=0
}
$('output').onclick=e=>{
 const {index,section,key,year}=e.target.dataset
 if(index!=null){
  const r=model.records[index]
  show(model.records.filter(t=>t.scope===r.scope&&(r.issues.includes('중복 후보')?t.year===r.year&&t.key===r.key:t.label===r.label&&t.key===r.key)),'입력 근거 · 동일 규칙 묶음')
 }else if(section!=null){
  const s=model.sections[section],deps=s.cells.get(year+'/'+key)?.inputs??[key]
  show(model.records.filter(r=>r.scope===s.scope&&r.year===year&&deps.includes(r.key)),key==='!margin'?'영업이익 ÷ 매출액 × 100':year+' · '+key)
 }
}
open(bundles[0])
