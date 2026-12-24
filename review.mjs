import {build,draw,compare,auditVersion} from './engine/audit.mjs'
const $=id=>document.getElementById(id)
const percent=n=>Number.isFinite(n)?(n*100).toFixed(2)+'%':'—'
const compact=n=>Number(n).toLocaleString('ko-KR',{maximumSignificantDigits:7})
export function mount({parsed,dict,fileName,version,esc,table,onChange}){
 const {inputs}=parsed
 let board=build(parsed,[],draw(inputs)),decisions={},dirty=false,tab=0,selected='',history=[],pending=false
 const menus=['예외','매핑 규칙','미래 가정','영향도','무작위 표본','전체 원장']
 const status=t=>decisions[t.key]?.status||'미검토'
 const items=()=>[...board.issues,...board.rules,...board.samples]
 const series=()=>[board.issues,board.rules.filter(g=>g.kind==='실적'),board.rules.filter(g=>g.kind==='가정'),board.rules,board.samples,inputs]
 const impact=g=>g.impact>=0?percent(g.impact):'—'
 const find=t=>[t.label,t.reason,t.entity+'.'+t.metric,...(t.rows||[t]).map(r=>r.id),...(t.rows||[t]).flatMap(r=>r.fields)].join(' ').toLowerCase().includes($('search').value.trim().toLowerCase())
 function list(){
  const filter=$('filter').value
  return series()[tab].filter(t=>find(t)&&(tab===5||filter==='전체'||status(t)===filter||t.state?.includes(filter)))
 }
 function line(t){
  const [y,p,e,m,u,v,src,ru,raw,k,why]=t.fields
  return [y+p,e,m,raw,ru,k,v,u,src,why].map(esc)
 }
 const heads=['연도','대상','계정','원천값','원단위','계수','표준값','단위','출처','근거']
 function focusItem(t){
  selected=t?.key
  if(!t){$('inspect').innerHTML='<p>해당 조건의 검토 항목이 없습니다.</p>';return}
  const g=t.kind?t:board.rules.find(g=>g.rows.some(r=>r.id===t.rows[0]?.id))
  const deltas=t.old?t.rows[0].fields.map((v,i)=>v===t.old.fields[i]?'':heads[i]+' '+t.old.fields[i]+' → '+v).filter(Boolean):[]
  const before=t.old?'<p class="warn">'+esc(deltas.join(' / '))+'</p>'+'<h3>이전 기록</h3>'+table(heads,[line(t.old)]):''
  const rowTable=t.rows.length?table(['연도','원천값','× 계수','표준값','단위'],t.rows.map(r=>{
   const [y,p,,,u,v,,,raw,k]=r.fields
   return [y+p,compact(raw),esc(k),compact(v),esc(u)]
  })):''
  let hint=''
  if(!t.rows.length){
   const a=board.model
   hint=table(['연도','NOPAT','순투자','필요 전년 투자','마진'],a.rows.slice(4).map(r=>[r.year,compact(r.nopat),compact(r.inv),r.required==null?'—':compact(r.required),percent(r.margin)]))+'<p><a href="#quality">사업 판단 확인</a>　<a href="#valuation">전환기 현금흐름 확인</a>　<a href="#audit">감사로 돌아오기</a></p>'
  }
  $('inspect').innerHTML='<h3>'+esc(t.label)+'　'+esc(t.reason||t.state)+'</h3>'+
   (g?'<p><b>'+esc(g.entity+'.'+g.metric)+'</b><br>'+esc(g.pattern)+'<br>'+esc(g.rawUnit)+' × '+esc(g.factor)+' → '+esc(g.unit)+'　 /　 '+g.rows.length+'건 묶음</p>':'')+
   rowTable+hint+before+
   (t.rows.length?'<p>'+esc([...new Set(t.rows.map(r=>r.fields[10]))].join(' / '))+'</p><details><summary>출처와 정밀값 확인</summary>'+table(heads,t.rows.map(line))+'</details>':'')+
   (g?'<p class="effect">묶음별 주당가치 변화　−10% 적용 <b>'+percent(g.effects[0])+'</b>　+10% 적용 <b>'+percent(g.effects[1])+'</b></p>':'')+
   '<div id="actions"><input id="memo" aria-label="검토 메모" placeholder="검토 근거 또는 보류 이유" value="'+esc(decisions[t.key]?.memo||'')+'"><button data-mark="승인">'+(t.kind?t.rows.length+'건 묶음 ':'')+'승인</button><button data-mark="보류">보류</button><button data-mark="미검토">판정 취소</button></div><p id="last"></p>'
  $('last').textContent=decisions[t.key]?.time?'최근 판정 '+new Date(decisions[t.key].time).toLocaleString('ko-KR')+'　'+status(t):'판정 시 메모가 반영됩니다.'
 }
 function update(){
  pending=false
  const groups=series(),all=items(),held=all.filter(t=>status(t)==='보류').length,done=all.filter(t=>status(t)==='승인').length
  const edited=board.rules.filter(g=>g.state.includes('변경')).length
  $('summary').innerHTML=[['입력 대사',inputs.length+'건'],['예외 미승인',board.issues.filter(t=>status(t)!=='승인').length],['신규 묶음',board.rules.filter(t=>t.state==='신규').length],['변경 묶음',edited],['보류',held],['검토 승인',done+' / '+all.length]].map(([l,n])=>'<div>'+l+'<b>'+n+'</b></div>').join('')
  $('brief').textContent=(dirty?'저장 전　 /　 ':'')+(board.model.holds.length?'모델 평가 보류 사유가 있습니다. ':'')+(held?'보류 사유를 해결하세요. ':done===all.length?'입력 검토 완료. 모델 경고는 별도입니다. ':'예외를 먼저 확인하고, 영향도가 큰 묶음부터 검토하세요. ' )+'실험값은 감사에서 제외됩니다.'
  $('tabs').innerHTML=menus.map((name,i)=>'<button data-tab="'+i+'" aria-pressed="'+(i===tab)+'">'+name+' '+groups[i].length+'</button>').join('')
  $('sample').hidden=tab!==4
  $('workspace').hidden=$('filter').hidden=tab===5
  $('all').hidden=tab!==5
  const visible=list()
  $('count').textContent=visible.length+'개 표시'
  if(tab===5){
   $('all').innerHTML=table(['규칙 판정',...heads],visible.map(t=>[status(board.rules.find(g=>g.rows.includes(t))),...line(t)]))
   return
  }
  const chosen=visible.find(t=>t.key===selected)||visible[0]
  $('queue').innerHTML=visible.map((t,i)=>{
   const tag=t.state||t.reason
   const sub=t.kind?t.entity+'.'+t.metric+'　'+t.rows.length+'건　'+tag:t.rows[0]?.id||tag
   return '<button data-index="'+i+'" aria-pressed="'+(chosen===t)+'"><span>'+esc(t.label)+'</span><strong>'+status(t)+'</strong><small>'+esc(sub)+'</small><b>'+(t.kind?impact(t):esc(tag))+'</b></button>'
  }).join('')
  focusItem(chosen)
  const active=$('queue').querySelector('[aria-pressed=true]')
  if(active&&active.offsetTop+$('queue').clientTop+active.offsetHeight>$('queue').scrollTop+$('queue').clientHeight)$('queue').scrollTop=active.offsetTop
  if(active&&active.offsetTop<$('queue').scrollTop)$('queue').scrollTop=active.offsetTop
 }
 function sync(){
  onChange(Object.fromEntries(items().map(t=>[t.key,status(t)])))
  update()
 }
 $('basis').textContent='기준 기록 없음 · 최초 검토'
 $('tabs').onclick=e=>{
  if(e.target.dataset.tab===undefined)return
  tab=+e.target.dataset.tab;selected='';$('filter').value='전체';$('search').value='';update()
 }
 $('inspect').oninput=()=>{pending=true;$('last').textContent='판정 버튼을 눌러 메모를 반영하세요.'}
 $('filter').onchange=$('search').oninput=update
 $('queue').onclick=e=>{
  const btn=e.target.closest('button')
  if(!btn)return
  selected=list()[+btn.dataset.index].key;update()
 }
 $('inspect').onclick=e=>{
  const mark=e.target.dataset.mark
  if(!mark)return
  const rows=list(),i=rows.findIndex(t=>t.key===selected)
  const decision={status:mark,time:new Date().toISOString(),memo:$('memo').value}
  decisions[selected]=decision;history.push({...decision,key:selected});dirty=true
  selected=[...rows.slice(i+1),...rows.slice(0,i)].find(t=>status(t)==='미검토')?.key||selected
  sync()
 }
 $('sample').onclick=()=>{
  if(board.samples.some(t=>status(t)!=='미검토'))return alert('검토한 표본이 있어 다시 추출할 수 없습니다. 판정을 취소한 뒤 추출하세요.')
  board.samples=build(parsed,[],draw(inputs)).samples
  dirty=true;update()
 }
 $('export').onclick=()=>{
  if(pending)return alert('판정 버튼으로 메모를 반영한 뒤 저장하세요.')
  const a=document.createElement('a')
  const payload={auditVersion,version,fileName,date:new Date().toISOString(),records:inputs,decisions,history,sample:board.samples.map(t=>t.rows[0].id),issues:board.issues.filter(t=>t.key.startsWith('row:'))}
  a.href=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}))
  a.download='audit-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  dirty=false;update()
 }
 $('import').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file||dirty&&!confirm('저장하지 않은 판정을 이전 기록으로 대체할까요?'))return
  try{
   const saved=JSON.parse(await file.text())
   if($('import').onchange!==restore)return
   // Old row-level confirmations never silently authorize a rule.
   const legacy=!saved.auditVersion&&saved.version===version&&Array.isArray(saved.records)
   if(legacy){
    saved.auditVersion=auditVersion;saved.sample=draw(inputs);saved.issues=[];saved.decisions={}
    for(const row of saved.records.filter(r=>r.status==='보류')){
     saved.issues.push({key:'row:'+row.id,reason:'기존 레코드 보류',old:row})
     saved.decisions['row:'+row.id]={status:'보류',memo:'이전 개별 판정'}
    }
   }
   const result=compare(saved,parsed,dict,version)
   board=result.board;decisions=result.decisions;history=Array.isArray(saved.history)?saved.history:[]
   dirty=legacy||!result.same;tab=0;selected='';$('search').value='';$('filter').value='전체'
   $('basis').textContent=(legacy?'구버전 비교 · 규칙 재승인 필요':result.same?'기록 복원':'증분 비교')+' · '+file.name+' · 기존 승인 유지 '+items().filter(t=>status(t)==='승인').length+'건'
   sync()
  }catch(err){alert('기록을 확인하세요. '+err.message)}
 }
 const restore=$('import').onchange
 update()
 return {dirty:()=>dirty||pending}
}
