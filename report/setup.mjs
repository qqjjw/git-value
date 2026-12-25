const fieldsUI={label:'항목명',year:'연도',value:'금액 또는 값',scope:'범위',unit:'단위',source:'출처',locator:'원문 위치'}
function setup(item,cfg,existing=false,focus=''){
 const {columns,years}=guessFields(item.data)
 const rows=item.data.rows
 const choices=Object.keys(fieldsUI).filter(k=>!years.length||!['year','value'].includes(k))
 const titles={scope:'연결, 별도, 국내 사업 등',unit:'원, 백만원, 억원, 개 등',source:'공시명, 파일명 또는 URL'}
 const units=['원','천원','백만원','억원','주','개','%']
 function field(k){
  const current=cfg.fields?.[k]===null?'':cfg.fields?.[k]??(columns.includes(k)?k:'')
  const fixed=Object.hasOwn(titles,k)
  const fallback=(cfg.fields?.[k]===null?cfg.defaults?.[k]:item.data.defaults?.[k]??cfg.defaults?.[k])??''
  return '<div><label>'+fieldsUI[k]+'<select id="col-'+k+'">'+option('',fixed?'직접 입력':k==='locator'?'입력 행 번호':'열 선택')+
    columns.map(c=>option(c,c,current===c)).join('')+'</select></label>'+
    (fixed?'<div id="fixedBox-'+k+'"><input id="fixed-'+k+'" aria-label="'+fieldsUI[k]+' 직접 입력" placeholder="'+titles[k]+'" value="'+esc(fallback)+'" list="opts-'+k+'">'+
    (k==='source'?'':'<div class="quick">'+(k==='unit'?['원','백만원','억원']:['연결','별도']).map(v=>'<button data-field="'+k+'">'+v+'</button>').join('')+'</div>')+'</div>':'')+'</div>'
 }
 const rules=[...definitions.map(d=>[d[0],d[1]]),...Object.entries(cfg.metrics??{}).map(([k,v])=>[k,v.name])]
 const checks=(name,list,values)=>'<div class="checks">'+list.map(([k,l])=>'<label><input type="checkbox" name="'+name+'" value="'+esc(k)+'" '+(values.includes(k)?'checked':'')+'>'+esc(l)+'</label>').join('')+'</div>'
 const header=[...columns,...years]
 const preview=table(header,rows.slice(0,3).map(row=>header.map(k=>esc(row[k]))))
 modal(existing?'자료 설정':'열과 단위 확인',
 '<p class="muted">'+rows.length+'행 · '+(years.length?esc(years.join(', '))+' 연도 열':'한 행에 값 하나')+' · 원본 미리보기</p>'+preview+
 '<label>보고서 이름<input id="name" value="'+esc(item.name)+'"></label>'+
 '<div class="grid">'+choices.map(field).join('')+'</div>'+
 '<datalist id="opts-scope"><option>연결</option><option>별도</option></datalist><datalist id="opts-unit">'+units.map(u=>option(u,u)).join('')+'</datalist>'+
 '<p class="hint">출처에 파일명을 사용하면 원본 링크 없이 파일명으로 기록합니다. 금액은 '+(cfg.currency==='USD'?'백만 USD':'억원')+'으로 환산합니다.</p>'+
 '<details id="required"><summary>필수 항목 선택</summary><p class="hint">값이 없을 때 경고할 항목을 고르세요. 일반 지표만 분석할 때는 선택을 해제할 수 있습니다.</p>'+
 '<button class="link" id="none">모두 해제</button>'+checks('required',rules,cfg.required??['sales','ebit','profit'])+'</details>'+
 '<details id="sign"><summary>비용 부호 반전</summary><p class="hint">음수로 표시된 비용을 양의 지출 기준으로 바꿉니다. 선택한 지표의 모든 연도와 범위에 적용됩니다.</p>'+
 checks('invert',rules.filter(([k])=>['cost','sga','tax','otherCost','financeCost',...(cfg.invert??[])].includes(k)),cfg.invert??[])+'</details>',
 '<button id="loadConfig">저장한 규칙 열기</button><input id="rulefile" type="file" hidden accept=".json"><button class="primary" id="apply">'+(existing?'변경 적용':'보고서 만들기')+'</button>')
 for(const k of Object.keys(titles)){
  const col=$('col-'+k)
  col.onchange=()=>$('fixedBox-'+k).hidden=!!col.value
  col.onchange()
 }
 for(const el of dlg.querySelectorAll('[data-field]'))el.onclick=()=>$('fixed-'+el.dataset.field).value=el.textContent
 $('none').onclick=()=>dlg.querySelectorAll('[name=required]').forEach(el=>el.checked=false)
 if(focus){$(focus).open=true;$(focus).scrollIntoView({block:'start'})}
 $('loadConfig').onclick=()=>$('rulefile').click()
 $('rulefile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return
  try{
   const rule=JSON.parse(await file.text())
   if(!existing&&rule.defaults?.source)rule.defaults.source=cfg.defaults?.source??''
   transform(item.data,rule)
   setup(item,{...rule,fields:{...guessFields(item.data).fields,...rule.fields}},existing)
  }catch(err){error('규칙 확인 · '+err.message)}
 }
 $('apply').onclick=()=>{
  const name=$('name').value.trim()
  if(!name)return error('보고서 이름을 입력하세요.')
  const fields={},defaults={},selected=new Set()
  for(const k of choices){
   const v=$('col-'+k).value
   if(v){
    if(selected.has(v))return error('같은 열이 두 번 선택됐습니다. '+v)
    fields[k]=v;selected.add(v)
   }else{
    if(k!=='locator'){
     const value=$('fixed-'+k)?.value.trim()
     if(!value){($('fixed-'+k)||$('col-'+k)).focus();return error('입력이 필요합니다 · '+fieldsUI[k])}
     defaults[k]=value
    }
    fields[k]=null
   }
  }
  const values=k=>Array.from(dlg.querySelectorAll('[name="'+k+'"]:checked'),el=>el.value)
  const next={...cfg,fields,defaults,invert:values('invert'),required:values('required')}
  delete next.automaticBase
  if(cfg.decisions?.length)next.decisions=[...cfg.decisions,'이후 자료 설정 변경 · 현재 적용값은 규칙 참조']
  if(!existing&&Object.keys(next.exclude??{}).length&&!confirm('불러온 규칙에 직접 제외한 위치가 있습니다. 이 자료에도 제외를 적용할까요? 취소하면 제외 없이 진행합니다.'))delete next.exclude
  try{
   if(!existing&&!canLeave())return
   renderData({...item,name},next,existing,'자료 설정을 적용했습니다. 숫자를 누르면 원문과 변환 내역이 열립니다.')
   if(!existing){dirty=true;window.scrollTo(0,0)}
  }catch(e){error(e.message)}
 }
}
function canLeave(){return !dirty||confirm('저장하지 않은 변경 내용이 사라집니다. 자료를 바꿀까요?')}
function ingest(text,name,pasted=false){
 const data=parsePaste(text)
 const cfg=automate(data,pasted?'':name)
 const item={name,text,data,custom:true}
 if(!canLeave())return
 renderData(item,cfg,false,'자동 처리 완료 · 확인할 값은 계산에서 제외했습니다. 자료 설정에서 보완할 수 있습니다.')
 dirty=true
 window.scrollTo(0,0)
}
function pasteDialog(){
 modal('엑셀 표 붙여넣기','<p>열 이름을 포함해 한 기업의 표를 복사하세요. 연도별 표와 한 행에 한 값이 있는 표 모두 가능합니다.</p>'+
 '<textarea id="clipboard" rows="7" aria-label="복사한 표" placeholder="항목&#9;2024&#9;2025&#10;매출액&#9;1,200&#9;1,500&#10;영업이익&#9;120&#9;180"></textarea>',
 '<button class="primary" id="read">다음 · 표 확인</button>')
 $('clipboard').focus()
 $('read').onclick=()=>{
  try{ingest($('clipboard').value,'붙여넣은 표',true)}catch(e){error(e.message)}
 }
}
async function loadFile(file){
 if(!file)return
 try{
  if(/\.xlsx?$/i.test(file.name))throw Error('엑셀에서 제목 행까지 복사해 표 붙여넣기를 사용하세요.')
  const text=await file.text()
  if(/\.html$/i.test(file.name)){
   const payload=text.match(/<script id="payload" type="application\/json">([\s\S]*?)<\/script>/)?.[1]
   if(!payload)throw Error('작업 저장으로 받은 HTML을 열어주세요.')
   const [item]=JSON.parse(payload)
   if(typeof item?.name!=='string'||typeof item.text!=='string')throw Error('작업 파일의 자료가 없습니다.')
   if(canLeave())renderData({name:item.name,text:item.text,data:parsePaste(item.text),custom:true},item.config??{},false,'저장한 원본과 규칙을 불러왔습니다.')
  }else{
   if(text.includes('\uFFFD'))throw Error('문자 인코딩을 확인하세요. CSV를 UTF-8로 저장하거나 엑셀에서 표를 복사하세요.')
   ingest(text,file.name)
  }
 }catch(e){error('파일을 열 수 없습니다. '+e.message)}
}
function openSample(i){
 const b=bundles[i]
 renderData({name:b.name,text:b.text,data:parsePaste(b.text),example:i},b.config??{},false)
}
$('sample').innerHTML=option('','예시 열기')+bundles.map((s,i)=>option(i,'예시 · '+s.name.split(' · ')[0])).join('')
$('sample').onchange=()=>{
 const id=$('sample').value
 if(id===''||!canLeave())$('sample').value=input.example??''
 else openSample(+id)
}
$('settings').onclick=()=>setup(input,config,true)
$('paste').onclick=pasteDialog
$('upload').onclick=()=>$('file').click()
$('file').onchange=e=>{loadFile(e.target.files[0]);e.target.value=''}
document.addEventListener('paste',e=>{
 if(dlg.open||e.target.closest?.('textarea,input,select'))return
 const text=e.clipboardData.getData('text/plain')
 if(!text.trim())return
 e.preventDefault()
 try{ingest(text,'붙여넣은 표',true)}catch(err){error(err.message)}
})
document.addEventListener('dragover',e=>{e.preventDefault();if(!dlg.open)$('dropOverlay').hidden=false})
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('dropOverlay').hidden=true})
document.addEventListener('drop',e=>{
 e.preventDefault();$('dropOverlay').hidden=true
 if(dlg.open)return error('먼저 이 창을 닫고 파일을 놓으세요.')
 if(e.dataTransfer.files.length!==1)return error('파일을 한 개씩 열어주세요.')
 loadFile(e.dataTransfer.files[0])
})
$('example').onclick=()=>download('연간실적-양식.csv','\uFEFF항목,2023,2024,2025,단위,범위,출처\r\n매출액,1000,1200,1500,억원,연결,예시 결산표\r\n영업이익,100,130,180,억원,연결,예시 결산표\r\n당기순이익,80,100,140,억원,연결,예시 결산표','text/csv')
$('undo').onclick=()=>{
 const prev=historyList.pop()
 if(!prev)return
 input={...input,name:prev.name};config=prev.config;model=transform(input.data,config)
 dirty=true;render('마지막 변경을 되돌렸습니다.')
}
$('save').onclick=()=>{
 const payload=JSON.stringify([{name:input.name,text:input.text,config}]).replaceAll('<','\\u003c')
 const doc=freshPage.replace(/(<script id="payload" type="application\/json">)[\s\S]*?(<\/script>)/,(_,start,end)=>start+payload+end)
 download(input.name+'-작업.html',doc,'text/html;charset=utf-8')
 dirty=false
 $('save').innerHTML=icon('save')+'작업 저장'
 $('notice').textContent='작업 HTML을 내려받습니다. 원본이 들어 있으니 개인 보관하세요. 다음에는 파일 열기에서 이어갈 수 있습니다.'
}
$('inspect').onclick=()=>{
 modal('전처리 기준과 코드','<p>'+esc(intent)+'</p><details><summary>적용된 규칙</summary><pre>'+esc(JSON.stringify(config,null,2))+'</pre></details><details><summary>실행 코드</summary><pre>'+esc(transformText)+'</pre></details>')
}
$('more').onclick=()=>{
 modal('저장 및 인쇄','<p class="muted">작업 저장으로 원본과 규칙을 한 파일에 보관할 수 있습니다.</p>'+
 '<button class="todo" id="print">보고서 인쇄 · PDF 저장</button><button class="todo" id="rules">다른 자료에 쓸 규칙 저장</button>'+
 '<button class="todo" id="export">검토 근거 내려받기</button><details><summary>고급 · 규칙 직접 편집</summary><textarea id="config" rows="10" aria-label="매핑 설정">'+esc(JSON.stringify(config,null,2))+'</textarea><button id="advanced">규칙 적용</button></details>')
 $('print').onclick=()=>{dlg.close();window.print()}
 $('rules').onclick=()=>download('mapping.json',config.automaticBase??config)
 $('export').onclick=()=>download('evidence.json',{name:input.name,config,intent,code:transformText,records:model.records,checks:allChecks(),missing:model.sections.map(s=>[s.scope,s.missing])})
 $('advanced').onclick=()=>{
  try{edit(JSON.parse($('config').value),'규칙을 적용했습니다.')}catch(e){error(e.message)}
 }
}
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}})
openSample(0)
