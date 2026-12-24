import {parse} from './engine/input.mjs'
import {version,analyze,value} from './engine/valuation.mjs'
const $=s=>document.querySelector(s)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const f=(v,n=1)=>Number.isFinite(v)?v.toLocaleString('ko-KR',{minimumFractionDigits:n,maximumFractionDigits:n}):'—'
const pct=v=>v==null?'—':f(v*100,2)+'%',num=v=>f(v,0)
function table(head,body,cl='plain'){
 const tr=(r,t)=>'<tr>'+r.map(v=>'<'+t+'>'+v+'</'+t+'>').join('')+'</tr>'
 return '<div class="scroll"><table class="'+cl+'">'+(head?'<thead>'+tr(head,'th')+'</thead>':'')+'<tbody>'+body.map(r=>tr(r,'td')).join('')+'</tbody></table></div>'
}
const block=(title,html)=>'<div><h3>'+title+'</h3>'+html+'</div>'
const pair=(...items)=>'<div class="'+(items.length===3?'three':'duo')+'">'+items.join('')+'</div>'
const section=(id,title,subtitle,html)=>'<section id="'+id+'"><h2>'+title+'<small>'+subtitle+'</small></h2>'+html+'</section>'
const annual=(rows,labels)=>table([...rows.map(r=>r.year+(r.year<2026?'A':'E')),'계정 / 억원'],Object.entries(labels).map(([k,l])=>[...rows.map(r=>l.endsWith('%')?pct(r[k]):f(r[k],2)),l.replace('%','')]),'annual')
function chart(rows){
 const points=rows.map(r=>r.sales),max=Math.max(1,Math.ceil(Math.max(...points)/500)*500)
 const fc=Math.max(1,...rows.map(r=>Math.abs(r.fcff))),X=i=>41+i*81,Y=y=>165-142*y/max
 let svg='<svg viewBox="0 0 672 263" role="img" aria-label="매출 추이와 기업 잉여현금흐름"><rect x="406" width="244" height="244" fill="#eeeeea"/>'
 for(let j=0;j<=5;j++)svg+='<path d="M0 '+Y(max*j/5)+'H650" stroke="#999" stroke-width=".7"/>'
 rows.forEach((r,i)=>{
 const x=X(i),y=Y(r.sales),bar=r.fcff/fc*32
 svg+='<g text-anchor="middle" font-size="12"><path d="M'+(x+40)+' 0V245" stroke="#aaa" stroke-width=".8"/><text x="'+x+'" y="'+(y-9)+'" font-weight="700">'+num(r.sales)+'</text><text y="'+(bar>=0?207-bar:207)+'" x="'+x+'" font-size="11">'+num(r.fcff)+'</text><rect x="'+(x-16)+'" y="'+(213-Math.max(0,bar))+'" width="32" height="'+Math.abs(bar)+'" fill="'+(i<5?'#222':'#23668b')+'"/><text x="'+x+'" y="259">'+r.year+(i<5?'A':'E')+'</text></g>'
 if(i)svg+='<path d="M'+X(i-1)+' '+Y(points[i-1])+'L'+x+' '+y+'" stroke="'+(i<5?'black':'#005989')+'" stroke-width="2.7" '+(i>=5?'stroke-dasharray="6 3"':'')+'/>'
 svg+='<circle cx="'+x+'" cy="'+y+'" r="3.5"/>'
 })
 return '<div class="scroll">'+svg+'<path stroke="black" d="M0 213H650"/></svg></div>'
}
let dict,base,inputs,fileName,marks={},current,mods={},ticket=0
const keys=['quote','fade','growth','roic','margin']
function render(){
 const {v,rows:r,w,x,cases,tax,holds,notes,reverse}=current
 const a=r[4],z=r[7],low=cases[0],high=cases[2]
 const stat=holds.length||Object.values(marks).includes('보류')?'평가 보류':notes.length?'가정 검토':'검토 가능'
 const annualGrowth=(start,end,n)=>start>0&&end>=0?(end/start)**(1/n)-1:null
 const price=v=>v?num(v.price):'—'
 const mast=[['가상 기업　/　SIM 01','COMPANY 01'],['기준가 ₩',num(x.quote)],['DCF 주당 ₩',price(v)],['안전마진',pct(v?.mos)],['WACC',pct(w)],['영구성장률',pct(x.growth)]]
 const report='<div class="mast">'+mast.map(([l,n])=>'<div><small>'+l+'</small><b>'+n+'</b></div>').join('')+'<div>VALUE<br>RECORD</div></div>'
 const left=block('평가 기준　2025.12',table(null,[['판정',stat],['가정 경고',notes.length+'건'],['실적 / 추정','5년 / 3년'],['전환 구간',x.fade+'년'],['안정기',2029+x.fade+'년']]))+block('주당가치 범위 / 원',table(null,cases.map((q,i)=>[['비관','기준','낙관'][i],price(q)])))
 const right=block('자본 구조 / 억원',table(null,[['차입금',num(x.debt)],['현금',num(x.cash)],['비지배지분',num(x.minority)],['주식 수 / 백만',f(x.shares)],['기업가치',num(v?.ev)],['주주가치',num(v?.equity)]]))+block('시장 내재 기대', '<p>3년 FCFF 성장률 <b class="blue">'+pct(reverse)+'</b><br>모델 성장률 '+pct(annualGrowth(a.fcff,z.fcff,3))+'</p>')
 $('#report').innerHTML=report+'<div class="hero"><div>'+left+'</div><div><p><b>━ 매출　 ▮ FCFF</b>　각각 별도 척도 / 억원　 <span class="blue">점선과 음영은 추정 기간</span></p>'+chart(r)+'</div><div>'+right+'</div></div>'+
 annual(r,{sales:'매출',growth:'매출 증가율%',ebitda:'EBITDA',ebit:'영업이익',margin:'영업이익률%',ni:'지배순이익',nopat:'세후영업이익',da:'감가상각비',capex:'설비투자',delta:'순운전자본 증가',fcff:'FCFF',owner:'Owner Earnings',roic:'기초자본 ROIC%'})+
 pair(block('영업 전망','<p class="essay">2025년부터 2028년까지 연평균 매출 성장률은 <b>'+pct(annualGrowth(a.sales,z.sales,3))+'</b>입니다. Product 1과 Product 2의 매출 증감은 각각 '+f(z.parts[0].rev-a.parts[0].rev)+'억원, '+f(z.parts[1].rev-a.parts[1].rev)+'억원입니다.</p>'),
 block('가치의 전제','<p class="essay">기준 시나리오의 잔존가치 비중은 <b>'+pct(v?.ev>0?v.terminal/v.ev:null)+'</b>입니다. 비관 시나리오에서 기준가 대비 하락 폭은 '+pct(low?.loss)+'입니다. '+(holds.length?'보류 사유를 먼저 확인하세요.':'시나리오에 발생 확률은 부여하지 않았습니다.')+'</p>'))
 const scenarios=table(['구분','산업 성장 충격','WACC','주당가치 ₩','안전마진','하락 폭'],cases.map((c,i)=>[['비관','기준','낙관'][i],pct((i-1)*x.shock),pct(w-(i-1)*x.spread),price(c),pct(c?.mos),pct(c?.loss)]))
 const offsets=[-.01,-.005,0,.005,.01]
 const sensitivity=table(['WACC / g',...offsets.map(o=>pct(x.growth+o))],offsets.map(o=>[pct(w+o),...offsets.map(j=>{
 const t=price(value(r,x,tax,w+o,x.growth+j))
 return o||j?t:'<b class="highlight">'+t+'</b>'
 })]))
 let detail=section('valuation','01　가치평가와 안전마진','VALUATION',scenarios+
 '<p>산업 성장률은 추정 3개 연도에 같은 폭으로 가감합니다. 안전마진 = 1 − 기준가 / 주당가치. 요구 수준 '+pct(x.hurdle)+' 기준 비관 시나리오의 가격 한도는 '+(low?.price>0?num(low.price*(1-x.hurdle))+'원':'산출 불가')+'입니다. 하락 폭은 주당가치를 0원 이상으로 제한한 기준가 대비 손실률입니다.</p>'+
 pair(block('주당가치 민감도 / 원',sensitivity),block('역산 DCF와 할인율',table(null,[['주식 자본비용',pct(x.rf+x.erp*x.beta)],['세후 차입비용',pct(x.kd*(1-tax))],['목표 부채 비중',pct(x.debt_weight)],['현재가 내재 FCFF 성장률',pct(reverse)],['3년 모형 FCFF 성장률',pct(annualGrowth(a.fcff,z.fcff,3))]])+'<p>역산은 2025년 FCFF가 3년간 일정하게 성장한 뒤 즉시 영구성장한다고 가정합니다. 탐색 범위는 −99%~300%입니다.</p>'))+
 (v?table(['연도','매출','영업이익률','NOPAT','증분 ROIC','순재투자','FCFF','현재가치'],v.flows.map(t=>[t.year,f(t.sales),pct(t.margin),f(t.nopat),pct(t.roi),f(t.inv),f(t.fcff),f(t.discounted)]))+
 '<p>전환기에는 매출 성장률과 마진이 안정기 목표로 선형 수렴합니다. 순재투자는 NOPAT 증감액을 증분 ROIC로 나눈 값이며 음수는 자본 회수입니다. 안정기 FCFF '+f(v.normalized)+'억원 = 다음 해 NOPAT × (1 − g / ROIC). 기업가치 '+f(v.ev)+'억원 = 명시 기간 현재가치 '+f(v.pv)+'억원 + 잔존가치 현재가치 '+f(v.terminal)+'억원.</p>':'<p>기준 DCF 산출 불가</p>'))
 const checks=[['사업 이해',x.understood?'확인 가정':'미확인'],['경제적 해자',x.moat?'확인 가정':'미확인'],['경영진 자본배분',x.governance?'확인 가정':'미확인'],['영업흑자 연수',r.slice(0,5).filter(b=>b.ebit>0).length+' / 5'],['순차입금 / EBITDA',a.ebitda>0?f((x.debt-x.cash)/a.ebitda)+'배':'—'],['2025 ROIC − WACC',a.roic==null?'—':f((a.roic-w)*100,2)+'%p']]
 detail+=section('quality','02　사업 적합성과 경제적 정합성','QUALITY',pair(block('사업 판단 / 가상 검토',table(null,checks)),block(stat+' / 검토 사유','<p class="warn">'+[...holds,...notes,...(Object.values(marks).includes('보류')?['입력 감사 보류 항목 존재']:[])].join('<br>')+'</p><p>보류 시에도 원인 분석을 위해 계산 가능한 수치는 표시합니다. 사업 판단과 감사 기록은 별개입니다.</p>'))+
 annual(r,{maintenance:'유지보수 투자',expansion:'성장 투자',base:'유지 운전자본 증가',owner:'Owner Earnings',inv:'순재투자',reinvest:'재투자율%',inc:'실현 증분 ROIC%',required:'필요 전년 순투자'})+
 '<p>Owner Earnings = 지배순이익 + 상각비 − 유지보수 투자 − 유지 운전자본 증가. 지배순이익은 독립 입력입니다. 증분 ROIC는 NOPAT 증가액 / 전년 순투자이며 전년 순투자가 양수일 때 표시합니다. 필요 전년 순투자는 NOPAT 증가액 / '+pct(x.incremental)+'입니다. 분모가 유효하지 않은 값은 —로 표시합니다.</p>')
 detail+=section('operations','03　제품별 매출과 사업부 손익','OPERATIONS',[0,1].map(k=>block('Product '+(k+1)+'　 /　 Segment '+(k+1),annual(r.map(b=>({...b.parts[k],year:b.year})),{asp:'ASP / 만원',asu:'ASU / 만 단위',bottom:'ASP × ASU',size:'시장 규모',share:'목표 점유율%',top:'시장 × 점유율',weight:'ASP 방식 비중%',rev:'인식 매출',unit:'단위원가 / 만원',cg:'매출원가',op:'판매관리비',am:'상각비',profit:'사업부 영업이익',inv:'설비투자',ppe:'기말 순유형자산'}))).join('')+
 annual(r,{cost:'전사 매출원가',sga:'사업부 판관비',overhead:'본사비',wc:'순운전자본'})+'<p>두 매출 추정치를 ASP 방식 비중과 그 잔여 비중으로 가중평균합니다. 영업이익은 두 부문의 이익 합계에서 본사비를 차감합니다.</p>')
 detail+=section('market','04　거시 환경과 경쟁우위','MARKET',annual(r,{gdp:'실질 GDP 성장률%',inflation:'물가상승률%',customers:'잠재 고객 증가율%',industry:'산업 판매량 증가율%',material:'투입가격 상승률%',price:'Competitor 1 가격 인상률%',comp:'Competitor 2 점유율%'})+
 '<p>가격 결정력은 ASP와 투입가격 변화를 함께 검토합니다. ASP는 물가와 경쟁사 1의 가격 인상률을 반영하고 자사 점유율은 경쟁사 2의 이탈률과 제품별 가산폭을 반영합니다. 실적 5년간 Product 1의 연평균 ASP 변화는 '+pct(annualGrowth(r[0].parts[0].asp,a.parts[0].asp,4))+', 단위원가 변화는 '+pct(annualGrowth(r[0].parts[0].unit,a.parts[0].unit,4))+'입니다.</p>')
 $('#detail').innerHTML=detail
 $('#status').textContent='v'+version+'　 /　 '+fileName+'　 /　 '+inputs.length+'건 대사 완료　 /　 '+(Object.keys(mods).length?'실험 가정 적용':'CSV 기준')+'　 /　 '+stat
}
function audit(){
 const q=$('#search').value.toLowerCase(),kind=$('#filter').value
 const subset=inputs.filter(t=>[t.kind,marks[t.id]||'미검토','전체'].includes(kind)&&(t.fields.join(' ')+t.label).toLowerCase().includes(q))
 $('#count').textContent='표시 '+subset.length+' / '+inputs.length+'　검토 완료 '+Object.values(marks).filter(m=>m==='확인').length+'　보류 '+Object.values(marks).filter(m=>m==='보류').length
 $('#ledger').innerHTML=table(['판정','구분','연도','대상','계정','표준값','단위','원천값','원단위','계수','출처','근거'],subset.map(t=>{
 const [y,p,e,m,u,v,src,ru,raw,factor,why]=t.fields
 return ['<select aria-label="'+esc(t.id)+'" data-key="'+esc(t.id)+'">'+['미검토','확인','보류'].map(o=>'<option '+(marks[t.id]===o?'selected':'')+'>'+o+'</option>').join('')+'</select>',...[t.kind,y+p,e,t.label+' / '+m,v,u,raw,ru,factor,src,why].map(esc)]
 }))
}
$('#ledger').onchange=e=>{marks[e.target.dataset.key]=e.target.value;audit();if($('#error').hidden)render()}
$('#search').oninput=$('#filter').onchange=audit
$('#export').onclick=()=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify({version,fileName,date:new Date().toISOString(),mods,records:inputs.map(t=>({...t,status:marks[t.id]||'미검토'}))},null,2)],{type:'application/json'}))
 a.download='review.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function fields(){
 $('#stage').value=''
 keys.forEach((k,i)=>$('#'+k).value=+(base[4].dcf[k]*(i<2?1:100)).toFixed(8))
}
function run(edit){
 try{
 const next={}
 if(edit)keys.forEach((k,i)=>{
 const input=$('#'+k)
 if(!input.value||!input.checkValidity()||!Number.isFinite(+input.value))throw Error(k+' 가정 범위 확인')
 next[k]=+input.value/(i<2?1:100)
 })
 mods=next;current=analyze(base,next);render();$('#error').hidden=true;$('#report').hidden=$('#detail').hidden=false
 }catch(e){$('#error').textContent=e.message;$('#error').hidden=false;$('#report').hidden=$('#detail').hidden=true;$('#status').textContent='계산 중단';window.scrollTo(0,0)}
}
async function load(file){
 const id=++ticket
 $('#content').hidden=true;$('#error').hidden=true
 try{
 const read=async url=>{const res=await fetch(url,{cache:'no-store'});if(!res.ok)throw Error(url+' 로드 실패');return res.text()}
 dict??=JSON.parse(await read('dictionary.json'))
 const csv=file?await file.text():await read('mapped.csv')
 if(id!==ticket)return
 const parsed=parse(csv,dict)
 base=parsed.data;inputs=parsed.inputs;marks={};fileName=file?.name||'mapped.csv'
 $('#filter').selectedIndex=0;$('#search').value=''
 fields();run(false);audit();$('#content').hidden=false
 }catch(e){if(id===ticket){$('#status').textContent='입력 오류　계산 중단';$('#error').textContent=e.message;$('#error').hidden=false}}
}
$('#apply').onclick=()=>run(true)
$('#restore').onclick=()=>{fields();run(false)}
$('#print').onclick=()=>window.print()
$('#reset').onclick=()=>load()
$('#upload').onchange=e=>{if(e.target.files[0])load(e.target.files[0]);e.target.value=''}
load()
$('#stage').onchange=e=>{if(e.target.value!=='')$('#fade').value=e.target.value}
$('#import').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 try{
  const saved=JSON.parse(await file.text())
  if(saved.version!==version||saved.records.length!==inputs.length)throw Error()
  const byId=new Map(saved.records.map(r=>[r.id,r]))
  const restored={}
  for(const t of inputs){
   const row=byId.get(t.id)
   if(JSON.stringify(row.fields)!==JSON.stringify(t.fields)||!['확인','보류','미검토'].includes(row.status))throw Error()
   restored[t.id]=row.status
  }
  marks=restored;audit();if($('#error').hidden)render()
 }catch{alert('현재 CSV 및 모델 버전과 일치하는 검토 기록이 필요합니다.')}
 e.target.value=''
}
