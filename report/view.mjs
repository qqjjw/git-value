const $=id=>document.getElementById(id)
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const num=(v,n=2)=>v==null?'—':v!==0&&Math.abs(v)<10**-n?String(+v.toPrecision(4)):v.toLocaleString('ko-KR',{maximumFractionDigits:n})
const icon=k=>'<svg aria-hidden="true"><use href="#i-'+k+'"/></svg>'
const table=(head,rows,cls='')=>'<div class="scroll"><table class="'+cls+'"><thead><tr>'+head.map(c=>'<th>'+esc(c)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
const option=(v,text,on=false)=>'<option value="'+esc(v)+'"'+(on?' selected':'')+'>'+esc(text)+'</option>'
const badge=(s,kind='')=>'<span class="badge '+kind+'">'+esc(s)+'</span>'
const nextIcon=icon('next')
// 공개용 목차 경로는 개인 작업 HTML에 남기지 않는다.
const siteNav=$('site-nav')
siteNav?.remove()
const freshPage='<!doctype html>\n'+document.documentElement.outerHTML
if(siteNav){
 const script=document.createElement('script')
 script.src=JSON.parse(siteNav.textContent)
 document.head.append(script)
}
const dlg=$('drawer')
let input,config,model,groups=[],historyList=[],dirty=false
const status=r=>r.reason?'excluded':r.issues.length?'issue':'ok'
const labelFor=k=>definitions.find(d=>d[0]===k)?.[1]??config.metrics?.[k]?.name??k
const samePosition=r=>r.scope+'|'+r.locator+'|'+r.label
const allChecks=()=>model.sections.flatMap((s,i)=>s.checks.map(c=>({...c,scope:s.scope,i})))
function error(message){
 const el=dlg.open?$('warning'):$('error')
 el.textContent=message;el.hidden=!message
}
function modal(title,content,foot=''){
 $('dlgtitle').textContent=title
 $('body').innerHTML=content
 $('foot').innerHTML=foot
 $('warning').hidden=true
 $('body').scrollTop=0
 if(!dlg.open)dlg.showModal()
}
$('close').onclick=()=>dlg.close()
dlg.onclose=()=>{if(!dlg.open)$('body').replaceChildren()}
function download(name,content,mime='application/json'){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([typeof content==='string'?content:JSON.stringify(content,null,2)],{type:mime}))
 a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function renderData(next,settings,remember=true,message=''){
 const result=transform(next.data,settings)
 if(remember){
  historyList.push({name:input.name,config})
  if(historyList.length>25)historyList.shift()
 }else historyList=[]
 input=next;config=settings;model=result;dirty=remember
 if(dlg.open)dlg.close()
 $('error').hidden=true
 render(message)
}
function edit(settings,msg){
 delete settings.automaticBase
 try{renderData(input,settings,true,msg)}catch(e){error(e.message)}
}
function render(message){
 $('notice').textContent=message
 $('undo').hidden=!historyList.length
 $('save').innerHTML=icon('save')+(dirty?'변경 저장':'작업 저장')
 const [name,...other]=input.name.split(' · ')
 $('title').innerHTML=esc(name)+(other.length?'<small>'+esc(other.join(' · '))+'</small>':'')
 $('sample').hidden=bundles.length===1&&!input.custom
 $('sample').value=input.example??''
 const records=model.records,first=model.sections[0],years=first.years
 const latest=years.at(-1)
 const cards=['sales','ebit','profit'].filter(k=>first.cells.has(latest+'/'+k))
 if(!cards.length)cards.push(...first.lines.filter(([k])=>first.cells.has(latest+'/'+k)).slice(0,3).map(([k])=>k))
 const summary=cards.map(k=>{
  const line=years.map(y=>first.cells.get(y+'/'+k)?.value)
  const v=line.at(-1),prev=first.cells.get((+latest-1)+'/'+k)?.value
  const pct=prev>0?(v/prev-1)*100:null
  const diff=pct==null?'전년 비교 불가':'전년 대비 '+(pct>0?'+':'')+num(pct,1)+'%'
  const spark=line.length>1&&line.every(Number.isFinite)?sparkline(line):''
  return '<button class="kpi" data-key="'+esc(k)+'" data-year="'+latest+'" data-section="0"><span>'+(model.sections.length>1?esc(first.scope)+' · ':'')+latest+' '+esc(labelFor(k))+'</span><strong>'+num(v)+'<i>'+esc(first.cells.get(latest+'/'+k).target)+'</i></strong><small class="'+(pct<0?'negative':pct>0?'positive':'')+'">'+diff+'</small>'+spark+'</button>'
 }).join('')
 const sheets=model.sections.map((s,i)=>{
  const units=new Set(s.lines.map(([,v])=>v.unit).filter(u=>u!=='%'))
  const unit=units.size===1?[...units][0]:''
  const lines=s.lines.map(([k,spec])=>[
   esc(spec.name)+(spec.unit===unit?'':' <small>('+esc(spec.unit)+')</small>'),
   ...s.years.map(y=>'<button class="num" data-section="'+i+'" data-key="'+esc(k)+'" data-year="'+y+'">'+num(s.cells.get(y+'/'+k)?.value)+'</button>')
  ])
  return '<section class="panel"><div class="bar"><h2>'+esc(s.scope||'범위 미지정')+' 실적</h2><span class="muted">'+(unit?'단위 '+esc(unit)+' · ':'')+'숫자를 눌러 원문 확인</span></div>'+
   (s.years.length&&lines.length?table(['항목',...s.years.map(y=>y+'년')],lines,'fin'):'<p class="pad">자료 설정에서 연도와 항목 열을 확인하세요.</p>')+
   (s.lines.some(([k])=>s.years.some(y=>!s.cells.has(y+'/'+k)))?'<p class="note">— 는 사용할 값이 없어 계산에서 빠진 항목입니다.</p>':'')+'</section>'
 }).join('')
 const ok=records.filter(r=>status(r)==='ok').length,excluded=records.filter(r=>r.reason).length
 groups=reviewGroups()
 const checks=allChecks(),total=records.length
 const side='<aside class="column side"><section class="panel review"><div class="pad"><h2>확인할 항목 '+badge(groups.length+'개',groups.length?'warn':'')+'</h2>'+
 '<p class="hint">'+(groups.length?'같은 문제는 여러 해를 묶어 표시합니다.':'남은 입력 오류가 없습니다. 원문 대조는 별도입니다.')+'</p></div><div id="queue"></div></section>'+
 (config.decisions?.length?'<section class="panel pad"><h2>자동 처리 근거</h2>'+config.decisions.map(d=>'<p class="hint">'+esc(d)+'</p>').join('')+'</section>':'')+
 '<section class="panel pad"><div class="bar"><h2>자료 반영 현황</h2><button class="link" id="all">원본 보기</button></div>'+
 '<div class="track"><span style="width:'+100*ok/total+'%"></span><i style="width:'+100*(total-ok-excluded)/total+'%"></i></div>'+
 '<div class="statline"><span>보고서 반영</span><b>'+ok+' / '+total+'개 값</b></div><div class="statline"><span>검토 대기</span><b class="bad">'+(total-ok-excluded)+'개 값</b></div>'+
 '<div class="statline"><span>직접 제외</span><b>'+excluded+'개 값</b></div></section>'+
 '<section class="panel"><div class="bar"><h2>계산 검증</h2><button id="checks" class="link">검증식 보기</button></div><div class="row pad" style="padding-top:0">'+
 ['일치','불일치','미검증'].map((s,i)=>badge(s+' '+checks.filter(c=>c.state===s).length,['','warn','gray'][i])).join('')+'</div>'+
 '<p class="note">필요한 값이 빠진 검증식은 미검증으로 남깁니다.</p></section></aside>'
 $('output').innerHTML='<button id="jump" class="todo" '+(!groups.length?'hidden':'')+'>확인할 항목 '+groups.length+'개 보기 '+nextIcon+'</button><div class="column">'+(cards.length?'<section class="panel" id="summary" style="grid-template-columns:repeat('+cards.length+',minmax(0,1fr))">'+summary+'</section>':'')+sheets+
 (config.invert?.length?'<p class="muted">부호 반전 적용 · '+config.invert.map(k=>esc(labelFor(k))).join(', ')+'</p>':'')+'</div>'+side+
 '<section class="panel" id="audit"><div class="bar"><h2>원본 전체 <small id="total"></small></h2><div class="row"><select id="filter" aria-label="반영 상태"><option value="all">전체</option><option value="issue">검토 대기</option><option value="ok">보고서 반영</option><option value="excluded">직접 제외</option></select><input type="search" id="query" aria-label="원본 검색" placeholder="연도, 계정, 출처 검색"></div></div><div id="ledger"></div></section>'
 for(const row of document.querySelectorAll('.fin tr'))if(['sales','ebit','profit'].includes(row.querySelector('button')?.dataset.key))row.classList.add('key')
 $('jump').onclick=()=>document.querySelector('.review').scrollIntoView()
 renderQueue()
 $('checks').onclick=()=>showChecks(checks)
 $('filter').onchange=$('query').oninput=()=>ledger()
 $('all').onclick=()=>{$('filter').value='all';$('query').value='';ledger();$('audit').scrollIntoView()}
 ledger()
}
function sparkline(line){
 const max=Math.max(...line),min=Math.min(...line)
 const pts=line.map((v,i)=>[3+66*i/(line.length-1),max===min?15:26-21*(v-min)/(max-min)])
 return '<svg viewBox="0 0 72 32" aria-hidden="true"><path fill="#dff1ea" d="M3 31 L'+pts.join(' ')+' L69 31 Z"/><polyline stroke="#368775" stroke-width="1.9" fill="none" points="'+pts.join(' ')+'"/><circle r="2.6" cx="69" cy="'+pts.at(-1)[1]+'" fill="#116955"/></svg>'
}
function ledger(limit=100){
 const q=$('query').value.toLowerCase(),filter=$('filter').value
 const rows=[]
 let count=0
 model.records.forEach((r,i)=>{
  if(filter!=='all'&&filter!==status(r))return
  if(![r.year,r.scope,r.label,r.key,labelFor(r.key),r.locator,r.source,r.reason,...r.issues].join(' ').toLowerCase().includes(q))return
  if(++count>limit)return
  rows.push(['<button data-index="'+i+'">'+esc(r.reason?'직접 제외':r.issues.join(' · ')||'반영')+'</button>',...[
   r.scope,r.year,r.label,r.key?labelFor(r.key):'—',r.raw,r.unit,num(r.value),r.target,r.locator].map(esc)])
 })
 $('total').textContent='· '+count+'개 값'
 $('ledger').innerHTML=table(['상태','범위','연도','원문명','보고서 항목','원본','단위','환산값','단위','위치'],rows)+(count>limit?'<button id="moreRows">다음 100개 보기</button>':'')
 if($('moreRows'))$('moreRows').onclick=()=>ledger(limit+100)
}
$('output').onclick=e=>{
 const el=e.target.closest('button')
 if(!el)return
 const {index,section,key,year,group}=el.dataset
 if(group!=null)return openGroup(groups[group])
 if(index!=null){
  const row=model.records[index]
  const group=groups.find(g=>g.records.includes(row))
  return group?openGroup(group):showEvidence([row],'원본 확인')
 }
 if(section!=null){
  const s=model.sections[section],deps=s.cells.get(year+'/'+key)?.inputs??[key]
  const rows=model.records.filter(r=>r.scope===s.scope&&r.year===year&&deps.includes(r.key))
  if(!rows.length)return missingInfo(s.scope,key,[year])
  showEvidence(rows,key==='!margin'?'영업이익 ÷ 매출액 × 100':year+'년 '+labelFor(key))
 }
}
