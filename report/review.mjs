const issueLabel={'미매핑':'항목 선택','결측':'빈 값','중복 후보':'중복 후보','단위 확인':'단위 확인','연도 확인':'연도 확인','숫자 형식':'숫자 확인','범위 누락':'범위 확인','출처 누락':'출처 확인'}
function reviewGroups(){
 const groups=new Map()
 function add(id,item,y,r){
  const k=JSON.stringify(id)
  if(!groups.has(k))groups.set(k,{...item,years:new Set(),records:[]})
  const g=groups.get(k)
  if(y)g.years.add(y)
  if(r)g.records.push(r)
 }
 for(const c of allChecks())if(c.state==='불일치')add(['check',c.scope,c.name],{check:c,title:c.name,scope:c.scope,kind:'금액 차이'},c.year)
 for(const r of model.records){
  if(status(r)!=='issue')continue
  const dup=r.issues.includes('중복 후보')
  const reason=dup?'중복 후보':r.issues[0]
  add(['row',r.scope,dup?r.key:r.label,reason,r.unit],{scope:r.scope,title:dup?labelFor(r.key):r.label||'계정명 없음',kind:issueLabel[reason],priority:dup?1:3},r.year,r)
 }
 for(const s of model.sections)for(const m of s.missing){
  const [y,k]=m.split('/')
  if(!model.records.some(r=>r.scope===s.scope&&r.key===k&&r.year===y&&status(r)==='issue'))
   add(['missing',s.scope,k],{scope:s.scope,missing:k,title:labelFor(k),kind:'필수값 없음',priority:2},y)
 }
 return [...groups.values()].sort((a,b)=>(a.priority??0)-(b.priority??0))
}
function renderQueue(expanded=false){
 $('queue').innerHTML=groups.slice(0,expanded?groups.length:5).map((g,i)=>
  '<button class="todo" data-group="'+i+'"><span><span class="mainline">'+esc(g.title)+'</span><small>'+badge(g.kind,'warn')+' '+esc(g.scope)+' · '+(g.years.size>1?g.years.size+'개 연도':esc([...g.years][0]||'연도 없음'))+'</small></span>'+nextIcon+'</button>'
 ).join('')+(groups.length>5?'<button id="expand" class="todo">'+(expanded?'접기':(groups.length-5)+'개 더 보기')+'</button>':'')
 if($('expand'))$('expand').onclick=()=>renderQueue(!expanded)
}
function openGroup(g){
 if(g.check)return showChecks(allChecks().filter(c=>c.scope===g.scope&&c.name===g.title))
 if(g.missing)return missingInfo(g.scope,g.missing,[...g.years])
 showEvidence(g.records,g.title)
}
function showChecks(checks){
 const rows=checks.map((c,i)=>{
  const cells=model.sections[c.i].cells
  const absent=c.keys.filter(k=>!cells.has(c.year+'/'+k))
  return [esc(c.scope),c.year,'<button data-check="'+i+'">'+esc(c.name)+'</button>',c.gap==null?'—':c.state==='일치'?'0':num(c.gap,8),badge(c.state,c.state==='불일치'?'warn':c.state==='미검증'?'gray':'')+(absent.length?' '+esc(absent.map(labelFor).join(', '))+' 없음':'')]
 })
 modal('계산 검증','<p>검증식을 누르면 계산에 사용한 값을 볼 수 있습니다. 차이가 표시 단위의 0.00000001 미만이면 일치로 표시합니다.</p>'+table(['범위','연도','검증식',config.currency==='USD'?'차이 (백만 USD)':'차이 (억원)','검증 결과'],rows),'<button id="signs">비용 부호 설정</button>')
 $('signs').onclick=()=>setup(input,config,true,'sign')
 for(const el of dlg.querySelectorAll('[data-check]'))el.onclick=()=>{
  const c=checks[el.dataset.check]
  const list=model.records.filter(r=>r.scope===c.scope&&r.year===c.year&&c.keys.includes(r.key))
  if(list.length)showEvidence(list,c.name)
  else error('이 검증식에 사용할 입력이 없습니다.')
 }
}
function missingInfo(scope,k,years){
 modal(labelFor(k)+' 입력 필요','<p>'+esc(scope)+' · '+esc(years.join(', '))+'년에 사용할 값이 없습니다.</p><p>원본에 다른 이름으로 있는 경우 해당 행을 눌러 연결하세요. 원본에도 없다면 결측으로 남겨두세요.</p>',
 '<button id="optional">필수 항목 설정</button><button class="primary" id="find">원본에서 찾기</button>')
 $('optional').onclick=()=>setup(input,config,true,'required')
 $('find').onclick=()=>{dlg.close();$('all').click();$('query').focus()}
}
function showEvidence(list,title){
 const locations=[...new Map(list.map(r=>[samePosition(r),r])).values()]
 const all=model.records
 const blocks=locations.map((r,i)=>{
  const same=all.filter(t=>samePosition(t)===samePosition(r))
  const prev=all.find(t=>t.index===r.index-1&&t.year===r.year)
  const url=/^https?:\/\//i.test(r.source)?'<a target="_blank" rel="noreferrer" href="'+esc(r.source)+'">원문 열기 ↗</a>':esc(r.source||'출처 없음')
  const years=same.map(t=>[list.length===1&&t===list[0]?'<b>'+esc(t.year)+' ◀</b>':esc(t.year),esc(t.raw??'—')+' '+esc(t.unit),t.value==null?'—':num(t.value,10)+' '+esc(t.target),esc(t.reason?'직접 제외':t.issues.join(' · ')||'반영')])
  return '<article><h3>'+esc(r.label||'계정명 없음')+'</h3><p class="hint">'+esc(r.scope)+' · '+esc(r.locator)+' · '+url+'</p>'+
   (prev?'<p class="hint">바로 앞 행　'+esc(prev.label)+'</p>':'')+
   table(['연도','원본','보고서','상태'],years)+
   '<p>'+esc(r.rule)+' → <b>'+esc(r.key?labelFor(r.key):'항목 미지정')+'</b></p>'+
   (r.reason?'<p class="bad">제외 사유　'+esc(r.reason)+'</p>':'')+
   '<p class="hint">환산 배율 '+(r.factor??'미정')+(r.sign===-1?' × (−1, 부호 규칙)':'')+'</p>'+
   '<div class="row" style="margin:12px 0"><button data-edit="'+i+'">'+(r.reason?'제외 취소':r.key?'연결 변경':'보고서 항목 선택')+'</button>'+
   (!r.reason?'<button data-skip="'+i+'">이 위치 제외</button>':'')+'</div></article>'
 }).join('')
 modal(title,(list.some(r=>r.issues.includes('중복 후보'))?'<p>같은 이름의 항목은 원문의 위치와 앞 행을 확인하세요. 중복 후보를 하나로 좁혀야 값이 반영됩니다.</p>':'')+blocks+
 '<details><summary>전처리 의도</summary><p>'+esc(intent)+'</p></details>',
 '<button id="adjust">열·단위 설정</button><button id="done" class="primary">확인</button>')
 $('done').onclick=()=>dlg.close()
 $('adjust').onclick=()=>setup(input,config,true)
 for(const btn of dlg.querySelectorAll('[data-edit]'))btn.onclick=()=>{
  const r=locations[btn.dataset.edit]
  if(r.reason){
   const cfg=structuredClone(config)
   delete cfg.exclude[samePosition(r)]
   edit(cfg,'제외를 취소하고 중복 여부를 다시 검사했습니다.')
  }else bind(r,false)
 }
 for(const btn of dlg.querySelectorAll('[data-skip]'))btn.onclick=()=>bind(locations[btn.dataset.skip],true)
}
function bind(r,skip){
 const pos=samePosition(r),scopeName=r.scope+'|'+r.label
 const same=model.records.filter(t=>samePosition(t)===pos)
 const similar=model.records.filter(t=>t.scope===r.scope&&t.label===r.label&&!t.reason&&!Object.hasOwn(config.aliases??{},samePosition(t)))
 const choices=[...definitions.map(([k,label])=>[k,label]),...Object.entries(config.metrics??{}).map(([k,v])=>[k,v.name])]
 const canGroup=!skip&&!Object.hasOwn(config.aliases??{},pos)&&similar.length>same.length&&
  new Set(similar.map(t=>t.year)).size===similar.length&&similar.every(t=>t.unit===r.unit)
 const form=skip?'<label>제외 사유<input id="reason" placeholder="예: 총포괄이익 귀속액으로 순이익과 중복"></label>':
  '<div class="grid"><label>적용 범위<select id="range">'+(canGroup?option('scope','같은 범위와 이름 전체'):'')+option('row','이 위치만')+'</select></label>'+
  '<label>보고서 항목<select id="target">'+option('','항목 선택')+option('!new','＋ 새 지표 만들기')+choices.map(([k,l])=>option(k,l,k===r.key)).join('')+option('!reset','직접 지정 해제')+'</select></label></div>'+
  '<div id="newMetric" class="grid" hidden><label>표시 이름<input id="newName" value="'+esc(r.label)+'"></label><label>표시 단위<input id="newUnit" value="'+esc(r.unit)+'"></label></div>'
 modal(skip?'보고서에서 제외':'보고서 항목 연결','<p>'+esc(r.scope)+'　/　<b>'+esc(r.label)+'</b>　/　'+esc(r.locator)+'</p>'+form+'<div class="box" id="impact"></div>',
 '<button id="back">이전</button><button id="bind" class="primary">'+(skip?'사유를 남기고 제외':'적용')+'</button>')
 $('back').onclick=()=>showEvidence([r],r.label)
 function impact(){
  const list=$('range')?.value==='scope'?similar:same
  $('impact').textContent=list.length+'개 값에 적용 · '+[...new Set(list.map(t=>t.year))].join(', ')+'년'
  if(!skip)$('newMetric').hidden=$('target').value!=='!new'
 }
 if(!skip)$('range').onchange=$('target').onchange=impact
 impact()
 $('bind').onclick=()=>{
  const cfg=structuredClone(config)
  if(skip){
   const reason=$('reason').value.trim()
   if(!reason)return error('제외하는 이유를 입력하세요.')
   cfg.exclude={...cfg.exclude,[pos]:reason}
  }else{
   let key=$('target').value
   if(!key)return error('보고서에 표시할 항목을 선택하세요.')
   if(key==='!new'){
    const name=$('newName').value.trim(),unit=$('newUnit').value.trim()
    if(!name||!unit)return error('이름과 표시 단위를 입력하세요.')
    if(choices.some(([,l])=>l===name))return error('같은 이름의 지표가 있습니다. 기존 항목을 선택하세요.')
    let n=1
    while(Object.hasOwn(cfg.metrics??{},'custom'+n))n++
    key='custom'+n
    cfg.metrics={...cfg.metrics,[key]:{name,unit}}
   }
   const rule=$('range').value==='scope'?scopeName:pos
   cfg.aliases={...cfg.aliases,[rule]:key}
   if(key==='!reset'){
    if(!Object.hasOwn(cfg.aliases,rule))return error('이 범위에 직접 지정한 규칙이 없습니다. 보고서에서 빼려면 이전 화면에서 이 위치 제외를 선택하세요.')
    delete cfg.aliases[rule]
   }
  }
  edit(cfg,skip?'원본과 제외 사유를 보존했습니다.':'규칙을 적용하고 단위와 중복을 다시 검사했습니다.')
 }
}
