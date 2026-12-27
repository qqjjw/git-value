import {mixView} from './mix-view.mjs'
import {depthView} from './depth-view.mjs'
import {analyze,prepare,defaults} from './model.mjs'
import {sensitivityGrid,offsets} from '../engine/valuation.mjs'
import {snapshot,units,validate} from '../core/audit.mjs'
import {contract} from './contract.mjs'
import {notebook} from './notebook.mjs'
import {trace} from './trace.mjs'
const load=async path=>{
 const response=await fetch(path,{cache:'no-cache'})
 if(!response.ok)throw Error('파일 읽기 실패 '+path)
 return response.text()
}
async function hash(s){
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))
 return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('')
}
const [raw,metadata]=await Promise.all([load('source.json'),load('meta.json')])
const meta=JSON.parse(metadata),source=JSON.parse(raw)
const missing=validate(source.entries,contract,source.sources??null)
const years=prepare(source.entries,source.sources)
const code=await Promise.all(meta.files.map(load))
if(await hash(raw)!==meta.version||await hash(code.join('\n'))!==meta.engine)throw Error('데이터와 계산 파일 버전 불일치 · 새로고침 후 확인하세요')
const data=snapshot(source)
const link=(y,k,v)=>v==='—'?v:'<button class="trace" data-year="'+y+'" data-metric="'+k+'">'+v+'</button>'
let current,marks={}
const $=s=>document.querySelector(s)
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const f=(v,n=1)=>Number.isFinite(v)?v.toLocaleString('ko-KR',{minimumFractionDigits:n,maximumFractionDigits:n}):'—'
const pct=v=>!Number.isFinite(v)?'—':f(v*100,2)+'%',num=v=>f(v,0)
function table(head,body,cl='plain'){
 const tr=(r,t)=>'<tr>'+r.map(v=>'<'+t+'>'+v+'</'+t+'>').join('')+'</tr>'
 return '<div class="scroll"><table class="'+cl+'">'+(head?'<thead>'+tr(head,'th')+'</thead>':'')+'<tbody>'+body.map(r=>tr(r,'td')).join('')+'</tbody></table></div>'
}
const block=(title,html)=>'<div><h3>'+title+'</h3>'+html+'</div>'
const pair=(...items)=>'<div class="'+(items.length===3?'three':'duo')+'">'+items.join('')+'</div>'
const section=(id,title,subtitle,html)=>'<section id="'+id+'"><h2>'+title+'<small>'+subtitle+'</small></h2>'+html+'</section>'
const annual=(rows,labels)=>table([...rows.map(r=>r.year+(r.year<2026?'A':'E')),'계정 / 억원'],Object.entries(labels).map(([k,l])=>[...rows.map(r=>link(r.year,k,l.endsWith('%')?pct(r[k]):f(r[k],2))),l.replace('%','')]),'annual')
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
function render(){
 const {v,rows:r,w,x,cases,tax,holds,notes,reverse}=current
 const a=r[4],z=r[7],low=cases[0],high=cases[2]
 const stat=holds.length||Object.values(marks).some(v=>['보류','오류','재검토'].includes(v))?'평가 보류':notes.length?'가정 검토':'검토 가능'
 const annualGrowth=(start,end,n)=>start>0&&end>=0?(end/start)**(1/n)-1:null
 const price=v=>v?num(v.price):'—'
 const mast=[['KRX　004370','농심'],['연말 종가 ₩',num(x.quote)],['DCF 주당 ₩',price(v)],['안전마진',pct(v?.mos)],['WACC',pct(w)],['영구성장률',pct(x.growth)]]
 const report='<div class="mast">'+mast.map(([l,n],i)=>'<div><small>'+l+'</small><b>'+(i>0&&i<5?link(2025,['','quote','dcf','mos','wacc'][i],n):n)+'</b></div>').join('')+'<div>VALUE<br>RECORD</div></div>'
 const left=block('평가 기준　2025.12',table(null,[['판정',stat],['가정 경고',notes.length+'건'],['실적 / 추정','5년 / 3년'],['전환 구간',x.fade+'년'],['안정기',2029+x.fade+'년']]))+block('주당가치 범위 / 원',table(null,cases.map((q,i)=>[['비관','기준','낙관'][i],price(q)])))
 const right=block('자본 구조 / 억원',table(null,[['차입·리스',num(x.debt)],['현금 등',num(x.cash)],['비지배지분',num(x.minority)],['주식 수 / 백만',f(x.shares,3)],['기업가치',num(v?.ev)],['주주가치',num(v?.equity)]]))+block('시장 내재 기대', '<p>3년 FCFF 성장률 <b class="blue">'+pct(reverse)+'</b><br>모델 성장률 '+pct(annualGrowth(a.fcff,z.fcff,3))+'</p>')
 $('#report').innerHTML=report+'<div class="hero"><div>'+left+'</div><div><p><b>━ 매출　 ▮ FCFF</b>　각각 별도 척도 / 억원　 <span class="blue">점선과 음영은 추정 기간</span></p>'+chart(r)+'</div><div>'+right+'</div></div>'+
 annual(r,{sales:'매출',growth:'매출 증가율%',ebitda:'EBITDA',ebit:'영업이익',margin:'영업이익률%',ni:'지배순이익',nopat:'세후영업이익',da:'감가상각비',capex:'설비투자',delta:'운전자본 투입',fcff:'FCFF',owner:'Owner Earnings',roic:'기초자본 ROIC%'})+
 pair(block('영업 전망','<p class="essay">2025년부터 2028년까지 연평균 매출 성장률은 <b>'+pct(annualGrowth(a.sales,z.sales,3))+'</b>입니다. 라면과 스낵의 매출 증감은 각각 '+f(z.ramen-a.ramen)+'억원, '+f(z.snack-a.snack)+'억원입니다.</p>'),
 block('가치의 전제','<p class="essay">기준 시나리오의 잔존가치 비중은 <b>'+pct(v?.ev>0?v.terminal/v.ev:null)+'</b>입니다. 비관 시나리오에서 기준가 대비 하락 폭은 '+pct(low?.loss)+'입니다. '+(holds.length?'보류 사유를 먼저 확인하세요.':'시나리오에 발생 확률은 부여하지 않았습니다.')+'</p>'))
 const scenarios=table(['구분','성장 충격','WACC','주당가치 ₩','안전마진','하락 폭'],cases.map((c,i)=>[['비관','기준','낙관'][i],pct((i-1)*x.shock),pct(w-(i-1)*x.spread),price(c),pct(c?.mos),pct(c?.loss)]))
 const grid=sensitivityGrid(r,x,tax,w)
 const sensitivity=table(['WACC / g',...offsets.map(o=>pct(x.growth+o))],offsets.map((o,i)=>[pct(w+o),...offsets.map((j,k)=>{
 const t=price(grid[i][k])
 return o||j?t:'<b class="highlight">'+t+'</b>'
 })]))
 let detail=section('valuation','01　가치평가와 안전마진','VALUATION',scenarios+
 '<p>비관·낙관은 라면 물량, 스낵 시장, 기타·해외 성장률에 ±1.5%p, 지역 마진에 ±0.4%p, WACC에 반대 방향 1%p를 적용합니다. 안전마진 = 1 − 기준가 / 주당가치. 요구 수준 '+pct(x.hurdle)+' 기준 비관 시나리오의 가격 한도는 '+(low?.price>0?num(low.price*(1-x.hurdle))+'원':'산출 불가')+'입니다. 하락 폭은 주당가치를 0원 이상으로 제한한 기준가 대비 손실률입니다.</p>'+
 pair(block('주당가치 민감도 / 원',sensitivity),block('역산 DCF와 할인율',table(null,[['주식 자본비용',pct(x.rf+x.erp*x.beta)],['세후 차입비용',pct(x.kd*(1-tax))],['목표 부채 비중',pct(x.debt_weight)],['연말가 내재 FCFF 성장률',pct(reverse)],['3년 모형 FCFF 성장률',pct(annualGrowth(a.fcff,z.fcff,3))]])+'<p>역산은 2025년 FCFF가 3년간 일정하게 성장한 뒤 즉시 영구성장한다고 가정합니다. 탐색 범위는 −99%~300%입니다.</p>'))+
 (v?table(['연도','매출','영업이익률','NOPAT','증분 ROIC','순재투자','FCFF','현재가치'],v.flows.map(t=>[t.year,f(t.sales),pct(t.margin),f(t.nopat),pct(t.roi),f(t.inv),f(t.fcff),f(t.discounted)]))+
 '<p>전환기에는 매출 성장률과 마진이 안정기 목표로 선형 수렴합니다. 순재투자는 NOPAT 증감액을 증분 ROIC로 나눈 값이며 음수는 자본 회수입니다. 안정기 FCFF '+f(v.normalized)+'억원 = 다음 해 NOPAT × (1 − g / ROIC). 기업가치 '+f(v.ev)+'억원 = 명시 기간 현재가치 '+f(v.pv)+'억원 + 잔존가치 현재가치 '+f(v.terminal)+'억원.</p>':'<p>기준 DCF 산출 불가</p>'))
 detail+=pair(block('주주가치 조정 / 2025년 말',table(null,[
 ['현금 및 현금성자산',f(a.cash)],['단기금융상품 × '+pct(x.depositRate),f(a.deposit*x.depositRate)],['장단기차입금',f(a.short+a.long)],['교환사채',f(a.bond)],['리스부채',f(a.lease1+a.lease2)],['비지배지분',f(x.minority)],['유통주식 수',num(x.shares*1e6)]])),
 block('현금성 자산과 희석 위험','<p>단기금융상품 전액을 잉여자산으로 보면 주당 '+num(a.deposit*100/x.shares)+'원이 더해집니다. 영업상 필요 현금과 사용 제한은 별도 확인이 필요합니다. 단기금융상품 제외 시 주당 '+num(v.price-a.deposit*x.depositRate*100/x.shares)+'원입니다. 기타금융자산은 가산하지 않았습니다. 교환사채는 부채로 차감하고 자사주는 제외했습니다. 교환가액은 '+num(a.exchangePrice)+'원입니다. 전량 교환 시 장부부채를 환입하고 '+num(a.exchangeShares*1e6)+'주를 추가하면 주당 '+num((v.equity+a.bond)*100/(x.shares+a.exchangeShares))+'원입니다.</p><p>무위험금리는 2025년 12월 한국 10년 국채금리 '+pct(x.rf)+'입니다. 베타, 주식 프리미엄, 차입비용과 부채비중은 조정 가능한 가정입니다.</p>'))
 detail+=section('quality','02　사업의 질과 재투자','QUALITY',
 pair(block('경쟁우위 검토','<p>국내 라면 금액 점유율은 2021년 '+pct(r[0].shinShare)+'에서 2025년 '+pct(a.shinShare)+'로 바뀌었습니다. 과반을 유지하지만 2025년 국내 라면 수요는 전년 대비 '+pct(a.demand/r[3].demand-1)+'입니다. 점유율만으로 해외 성장과 가격 결정력을 보증할 수 없습니다.</p>'),
 block('현금 전환과 투자 부담','<p>2025년 영업현금흐름은 '+f(a.cfo)+'억원이며 운전자본 투입은 '+f(a.delta)+'억원입니다. 투자 지출이 연도별로 달라 2025년의 낮은 지출을 그대로 연장하지 않았습니다. 기준 시나리오 안전마진은 '+pct(v?.mos)+'로 요구 수준 '+pct(x.hurdle)+' 대비 '+(v?.mos==null?'판정 불가':v.mos>=x.hurdle?'충족':'미달')+'입니다.</p>'))+
 annual(r,{cfo:'공시 영업현금흐름',lease:'사용권 취득·변경',maintenance:'유지투자 추정',inv:'순재투자',reinvest:'재투자율%',inc:'증분 ROIC%',owner:'Owner Earnings 추정'})+
 '<p>현금 투자 = 유형·무형자산 취득액. 기업 FCFF = 세후영업이익 + 상각비 − 현금 투자 − 사용권자산 취득·변경 − 운전자본 투입. 실적 기간에도 세후영업이익과 FCFF는 모형 산출값입니다. Owner Earnings는 지배순이익 + 연결 상각비 − 유지투자 − 사용권 취득·변경 − 양의 운전자본 투입으로 근사합니다. 추정 지배순이익은 2025년 지배순이익과 세후영업이익의 차액을 유지합니다.</p><p>ROIC의 기초 자본은 유형자산 순액, 사용권자산, 매출채권, 재고에서 매입채무를 뺀 근사치입니다. 추정 자본은 전기 자본에 순재투자를 더합니다. 증분 ROIC는 NOPAT 증가액 / 전년 양의 순투자입니다. 2026년은 정상 세율 전환 효과가 있습니다.</p><p class="warn">검토 사항　'+notes.concat(holds).join(' / ')+'</p>')
 detail+=section('operations','03　제품 매출과 지역별 영업손익','OPERATIONS',
 block('제품별 총매출에서 연결 매출까지',annual(r,{ramen:'라면',snack:'스낵',other:'기타',deduct:'매출에누리 등',sales:'연결 순매출',shin:'신라면 40개 / 원',shrimp:'새우깡 20개 / 원',shinShare:'국내 라면 점유율%',shrimpShare:'국내 스낵 점유율%'}))+
 '<p>신라면 120g과 새우깡 90g은 연말 부가세 포함 상자 출고가입니다. 실제 평균판매단가와 전 세계 판매수량은 확보되지 않아 라면 매출에 단가 성장률과 판매량 성장률을 곱합니다. 스낵은 전년 매출 × (1 + 시장 성장률) × 국내 금액 점유율의 전년 대비 배율입니다. 국내 닐슨 기반 회사 추정치가 연결 실적에도 같은 방향으로 작용한다고 가정합니다.</p>'+
 block('매출 배분과 이익 대사',annual(r,{korea:'한국 외부매출',foreign:'해외 외부매출',usa:'미국 외부매출 (해외 내)',kop:'한국 영업이익',fop:'해외 영업이익',elim:'조정·제거',ebit:'연결 영업이익'}))+
 '<p>지역별 외부고객 매출은 제품 매출과 같은 실적을 다른 기준으로 보여줍니다. 두 표를 합산하지 않습니다. 추정 시 해외 성장률을 먼저 적용한 뒤 한국은 연결 매출의 잔액으로 계산합니다. 각 지역의 영업이익 / 외부매출 비율과 연결 조정률은 2025년 기준입니다.</p>')
 detail+=section('market','04　산업·거시 환경과 경쟁사','MARKET',annual(r.slice(0,5).map(b=>({...b,sam:b['003230Op']/b['003230Sales'],ott:b['007310Op']/b['007310Sales'],people:b.population/1e4})),{people:'한국 인구 / 만 명',wb:'한국 물가 상승률%',gdp:'한국 실질 GDP 성장률%',demand:'한국 라면 / 백만 식',usDemand:'미국 라면 / 백만 식',wheat:'소맥 USD/t',palm:'팜유 USD/t','003230Sales':'삼양식품 매출',sam:'삼양식품 영업이익률%','007310Sales':'오뚜기 매출',ott:'오뚜기 영업이익률%',margin:'농심 영업이익률%'})+
 '<p>삼양식품과 오뚜기는 연결 전사 기준으로 제품 구성이 다릅니다. 2021~22년은 Stock Analysis, 2023~25년은 각 사 사업보고서입니다. 한국·미국 수요는 세계라면협회, 인구와 물가·GDP는 세계은행, 원재료 국제가격은 농심 공시 기준입니다. 이 지표들은 가정 검토용이며 매출에 중복 적용하지 않습니다.</p>')
 const issues=r.filter(b=>[2021,2023,2024].includes(b.year))
 detail+=section('review','05　기존 대사 경고 13건 검토','DART RECONCILIATION',
 block('순이익 3건　귀속 범위 차이 확인',table(['연도','지배주주 귀속','비지배 귀속','연결 순이익','차이'],issues.map(b=>[b.year,f(b.parent,4),f(b.nci,4),f(b.profit,4),f(b.parent+b.nci-b.profit,4)])))+
 '<p>Alpha Spread 손익계산서의 순이익은 지배기업 귀속, 현금흐름표의 시작값은 연결 전체와 대응합니다. 3개 연도 모두 DART 원 단위로 두 귀속액의 합계를 검증했습니다. 수치가 달라도 같은 항목으로 덮어쓰지 않았습니다.</p>'+
 block('유형자산 10건　기존 총액 매핑 제외',table(['연도','총장부금액','상각누계액','정부보조금','공시 순액','사용권자산 별도','차이'],years.map(b=>[b.year,...[b.gross,b.acc,b.grant,b.net,b.rou,b.gross+b.acc+b.grant-b.net].map(v=>f(v,4))])))+
 '<p>기존 원천의 PP&E Gross와 Net은 같은 축약값이므로 취득원가로 쓸 수 없습니다. DART 유형자산 주석에서 자산 종류별 총액과 부호 있는 상각누계액·보조금을 합산했습니다. 사용권자산은 별도입니다. 차이는 총액 + 누계액 + 보조금 − 공시 순액입니다. <a href="../review/">최초 원장과 경고 보기</a></p>')
 const sensitivityRows=Object.entries({depositRate:['단기금융상품 인정 비율',-.1],opShift:['영업이익률',.005],price:['라면 단가 성장률',.01],volume:['라면 판매량 성장률',.01],capexRate:['현금 투자율',.01],growth:['영구성장률',.005],erp:['주식 프리미엄',.005],margin:['안정 마진',.005]}).map(([key,[label,d]])=>{
  const delta=key==='depositRate'&&x[key]<.1?.1:d
  const alt=analyze(years,{...x,[key]:x[key]+delta}).v
  return [label,f(delta*100,1)+'%p',alt?.price,alt?alt.price-v.price:null]
 }).sort((a,b)=>Math.abs(b[3])-Math.abs(a[3]))
 detail+=section('impact','가정별 주당가치 영향도','ONE AT A TIME',table(['가정','변경 폭','변경 후 주당가치','차이 / 원'],sensitivityRows.map(([l,d,p,g])=>[l,d,num(p),num(g)]))+'<p>적용한 가정에서 한 항목씩 변경합니다. 상승·하락 폭은 검토용이며 확률은 아닙니다. —는 평가 조건 미충족입니다.</p>')
 $('#detail').innerHTML='<section id="mix"></section>'+depthView(years,current,{link,table,section,block,pct,f,num})+detail
 mixView(current,{num,pct,f,table})
 $('#active').textContent='추정 적용값　세율 '+pct(tax)+' / 상각비율 '+pct(current.daRate)+' / 사용권 취득비율 '+pct(current.leaseRate)+' / 증분 매출 대비 운전자본 '+pct(current.working)+' / 에누리율 '+pct(-a.deduct/(a.sales-a.deduct))+' · 전환기 출발 증분 ROIC 10.5%'
}
const params={
 price:['라면 단가 성장',-15,30],volume:['라면 물량 성장',-15,30],snackMarket:['스낵 시장 성장',-15,30],shareDelta:['스낵 점유율 증감 %p',-5,5],otherGrowth:['기타 성장',-15,30],foreignGrowth:['해외 성장',-15,30],opShift:['지역 마진 증감 %p',-3,5],capexRate:['매출 대비 현금 투자',0,20],keep:['유지투자 비중',0,100],depositRate:['단기금융상품 인정',0,100],beta:['베타 (배)',0,3],erp:['주식 위험 프리미엄',0,15],kd:['세전 차입비용',0,20],debt_weight:['목표 부채 비중',0,80],growth:['영구성장률',0,8],margin:['정상 영업이익률',1,15],roic:['정상 증분 ROIC',1,30],fade:['전환 기간 (년)',0,15],hurdle:['요구 안전마진',0,80]}
const scale=k=>['fade','beta'].includes(k)?1:100
$('#form').innerHTML=Object.entries(params).map(([k,[name,min,max]])=>'<label>'+name+(name.includes('%')||scale(k)===1?'':' %')+'<input name="'+k+'" type="number" min="'+min+'" max="'+max+'" required step="'+(k==='fade'?1:'any')+'" value="'+Number((defaults[k]*scale(k)).toFixed(5))+'"></label>').join('')+'<button id="apply">다시 계산</button><button type="reset">기본 가정 복원</button>'
let applied
function run(){
 $('#pin').textContent='적용 가정 기억'
 try{
 const settings=Object.fromEntries([...new FormData($('#form'))].map(([k,v])=>[k,Number(v)/scale(k)]))
 current=analyze(years,settings)
 if(!current.v)throw Error('영구성장률은 WACC와 정상 증분 ROIC보다 낮아야 합니다.')
 applied=Object.fromEntries([...new FormData($('#form'))].map(([k,v])=>[k,Number(v)]))
 render()
 focusPanel()
 $('#alert').textContent=''
 $('#save').disabled=false
 }catch(e){$('#focus').hidden=true;$('#alert').textContent=e.message;$('#report').innerHTML=$('#detail').innerHTML=$('#active').innerHTML='';$('#save').disabled=true}
}
$('#form').onsubmit=e=>{e.preventDefault();run()}
$('#form').onreset=()=>setTimeout(run,0)
$('#form').oninput=()=>{$('#alert').textContent='수정 중입니다. 다시 계산을 누르기 전까지 이전 결과가 표시됩니다.'}
$('#save').onclick=()=>{
 const keys=['year','sales','ramen','snack','other','deduct','korea','foreign','kop','fop','elim','ebit','ni','nopat','da','capex','lease','delta','fcff','owner']
 const csv=[keys,...current.rows.map(r=>keys.map(k=>r[k]))].map(row=>row.join(',')).join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='004370-2021-2028-100mKRW.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}

const inputs=source.entries
const groups=[...new Set(inputs.map(r=>r[1]))]
$('#sources').innerHTML=section('ledgerNS','06　입력 감사와 출처','SOURCE REVIEW',
 '<p>실적은 연결 재무제표와 주석을 우선했습니다. 매출 품목별 반올림 차이는 0.02억원 이내로 확인했습니다. 전환기, 베타, ERP, 미래 영업 변수와 단기금융상품 인정 비율은 공시값이 아닌 자체 가정입니다.</p>'+
 '<details><summary>전처리 의도와 범위</summary>'+meta.rules.map(t=>'<p class="intent">'+esc(t.intent)+'　<a href="'+t.file+'">'+t.file+'</a></p>').join('')+'</details>'+
 '<div class="tools"><select id="group"><option value="">전체 입력 '+inputs.length+'건</option>'+groups.map(k=>'<option value="'+k+'">'+k+' · '+esc(inputs.find(e=>e[1]===k)[3])+'</option>').join('')+'</select><input id="find" placeholder="연도, 계정명, 출처 검색"><span id="total"></span></div><div id="evidence"></div><div class="tools"><select id="memoKey">'+groups.map(k=>'<option>'+k+'</option>').join('')+'</select><input id="memoText" placeholder="선택 계정의 검토 메모" style="flex:1"><button id="memoSave">메모 저장</button></div><p>승인은 같은 키의 표시된 전체 연도 묶음에 적용됩니다. 원문 대조 여부는 메모에 남겨주세요. 값·근거·단위가 바뀌면 해당 묶음만 재검토합니다.</p>')
function audit(){
 const key=$('#group').value,q=$('#find').value.trim().toLowerCase()
 const list=inputs.filter(t=>(!key||t[1]===key)&&t.join(' ').toLowerCase().includes(q)).sort((a,b)=>b[0]-a[0])
 $('#total').textContent=list.length+'건 / 보류 '+Object.values(marks).filter(x=>x==='보류').length+'개 계정'
 $('#evidence').innerHTML=table(['연도','계정 판정','표준 키','원문 항목','원천값','단위','모델 값','원문'],list.map(([y,k,id,label,v,u])=>[
 y,'<select aria-label="'+k+'" data-key="'+k+'">'+['미검토','승인','보류','오류',...(marks[k]==='재검토'?['재검토']:[])].map(s=>'<option '+(marks[k]===s?'selected':'')+'>'+s+'</option>').join('')+'</select>',k,esc(label),v.toLocaleString('ko-KR',{maximumFractionDigits:10}),u,years[y-2016][k].toLocaleString('ko-KR',{maximumFractionDigits:10})+' '+(({'원':'억','천원':'억','백만원':'억','주':'백만주','%':'비율'})[u]||u),'<a target="_blank" rel="noreferrer" href="'+esc(source.sources[id])+'">'+id+' ↗</a>']))
}
$('#group').onchange=$('#find').oninput=audit
const desk=notebook({data,keys:[...new Set([...contract.keys()].map(id=>id.split('/')[1]))],params,engine:meta.engine,refresh})
const {book}=desk
marks=desk.marks()
function refresh(){
 marks=desk.marks()
 audit()
 if(!$('#save').disabled){render();focusPanel()}
}
function focusPanel(){
 const {x,v,rows}=current,base=book.base,diff=desk.diff()
 const effect=years[9].deposit*100/x.shares,low=v.price-effect*x.depositRate
 const threshold=(x.quote-low)/effect
 const pending=groups.filter(k=>['보류','오류','재검토'].includes(marks[k]))
 const unreviewed=groups.filter(k=>!marks[k]||marks[k]==='미검토')
 const changed=base?Object.keys(applied).filter(k=>base.settings[k]!==applied[k]):[]
 const changeText=base?esc(base.date.slice(0,10))+' 대비 입력 '+diff.length+'건 · 가정 '+changed.length+'건 · 주당 '+(v.price>=base.price?'+':'')+num(v.price-base.price)+'원'+(base.engine!==meta.engine?' · 계산 코드 변경':''):'비교 기준 미지정'
 const gap=v.flows[3]?.fcff/rows[7].fcff-1
 let bridge=''
 if(base&&changed.length){
  try{
   const settings=Object.fromEntries(Object.keys(params).map(k=>[k,base.settings[k]/scale(k)]))
   const fixed=analyze(years,settings).v
   if(fixed){
    const signed=n=>(n>0?'+':'')+num(n)+'원'
    bridge='<p>저장 당시 '+num(base.price)+'원 → 이전 가정으로 재계산 '+num(fixed.price)+'원 → 현재 '+num(v.price)+'원　 /　입력·모델 효과 '+signed(fixed.price-base.price)+' · 가정 효과 '+signed(v.price-fixed.price)+'</p>'
   }
  }catch{bridge='<p>이전 가정으로 재계산할 수 없습니다.</p>'}
 }
 $('#focus').hidden=false
 const customized=Object.keys(applied).filter(k=>Math.abs(applied[k]/scale(k)-defaults[k])>1e-10)
 $('#focus').innerHTML='<div class="tools"><b>검토함　'+pending.length+'건 우선 · 미검토 '+unreviewed.length+'개 계정 · 참고 결측 '+missing.length+'건</b><button id="queue">계정 검토 →</button><button id="compare">'+changeText+'</button></div>'+
 (customized.length?'<p><strong>개인 가정 적용</strong>　'+customized.map(k=>params[k][0]+' '+applied[k]+(scale(k)===1?'':'%')).join(' · ')+'</p>':'')+
 '<p><strong>단기금융상품</strong>　'+link(2025,'deposit',f(years[9].deposit)+'억원')+' 중 '+pct(x.depositRate)+' 인정 · 전액 제외 '+num(low)+'원 ↔ 전액 인정 '+num(low+effect)+'원　'+(threshold>=0&&threshold<=1?'기준가와 같아지는 비율 <b>'+pct(threshold)+'</b>':'범위 내 기준가 교차 없음')+'　<button id="adjust">가정 조정</button></p>'+
 '<p>실판매량 미확보 · 국내 점유율 대용 · 유지투자 추정　'+(Math.abs(gap)>.2?' / 전환 첫해 FCFF '+pct(gap)+' 변동 · <a href="#valuation">재투자 방식 확인</a>':'')+(missing.length?' / 결측 '+esc(missing.join(', ')):'')+'</p>'
 $('#queue').onclick=()=>openDrawer(2025,pending[0]||(unreviewed.includes(book.last)?book.last:null)||unreviewed[0]||'deposit',true)
 $('#compare').onclick=openDesk
 $('#adjust').onclick=()=>{$('[name=depositRate]').focus();$('[name=depositRate]').select()}
 $('#changes').innerHTML='<h3>'+changeText+'</h3>'+bridge+changed.map(k=>'<p>'+params[k][0]+'　'+esc(base.settings[k])+' → '+applied[k]+'</p>').join('')+
 diff.map(d=>'<p>'+esc(d.key)+'　'+d.kind+'　'+esc(d.before?.slice(0,d.kind==='근거·단위 변경'?5:4).join(' ')??'—')+' → '+esc(d.after?.slice(0,d.kind==='근거·단위 변경'?5:4).join(' ')??'—')+'</p>').join('')
}
function openDesk(){$('#desk').open=true;$('#desk').scrollIntoView()}
$('a[href="#desk"]').onclick=openDesk
function valid(){
 if($('#save').disabled||$('#alert').textContent){alert('유효한 가정으로 다시 계산 후 저장하세요.');return false}
 return true
}
$('#pin').onclick=()=>{if(valid()){book.settings=applied;desk.save();$('#pin').textContent='적용 가정 기억 ✓'}}
$('#checkpoint').onclick=()=>{if(valid())desk.checkpoint(current.v.price,applied)}
$('#evidence').onchange=e=>desk.decide(e.target.dataset.key,e.target.value)
$('#memoKey').onchange=()=>{$('#memoText').value=book.memos[$('#memoKey').value]||'';$('#memoSave').textContent='메모 저장'}
if(groups.includes(book.last))$('#memoKey').value=$('#group').value=book.last
$('#memoKey').onchange()
$('#memoText').oninput=()=>$('#memoSave').textContent='메모 저장'
$('#memoSave').onclick=()=>{book.last=$('#memoKey').value;book.memos[$('#memoKey').value]=$('#memoText').value;desk.save();$('#memoSave').textContent=$('#saved').textContent}
$('#group').onchange=()=>{book.last=$('#group').value;desk.save();audit();if($('#group').value){$('#memoKey').value=$('#group').value;$('#memoKey').onchange()}}
const drawer=$('#drawer')
function openDrawer(y,key,queue=false){
 const {facts,steps,assumptions}=trace(y,key)
 const keys=queue?[key]:[...new Set(facts.map(id=>id.split('/')[1]))]
 const order=['오류','보류','재검토','미검토','승인']
 const sorted=[...groups].sort((a,b)=>order.indexOf(marks[a]||'미검토')-order.indexOf(marks[b]||'미검토'))
 const status=k=>marks[k]||'미검토'
 const kind=queue?'계정별 검토':y>2025?'자체 추정':steps.length?'모델 계산':'수집 입력'
 drawer.innerHTML='<h2>'+kind+'　'+(queue?'':y+' · ')+esc(key)+'<button id="closeDrawer">닫기 ×</button></h2>'+
 (queue?'<div class="tools"><select id="jump">'+sorted.map(k=>'<option value="'+k+'" '+(k===key?'selected':'')+'>'+status(k)+' · '+k+'</option>').join('')+'</select><button id="next">다음 미검토 →</button></div>':'')+
 (steps.length?'<p>'+esc(steps[0])+'</p>':'')+
 (steps.length>1?'<details><summary>계산 경로 '+steps.length+'개</summary>'+steps.map(s=>'<p>'+esc(s)+'</p>').join('')+'</details>':'')+
 (assumptions.length?'<h3>사용 중인 가정</h3><p>'+assumptions.map(k=>(params[k]?.[0]||'전환기 출발 증분 ROIC')+' '+(scale(k)===1?f(current.x[k],2):pct(current.x[k]))).join(' · ')+'</p>':'')+
 '<p>단위·기간·필수값 검사 통과. 원문은 직접 대조하세요. <b>판정은 각 계정의 전체 연도 묶음에 적용</b>되며 개별 수치 확인과 구분됩니다. 굵은 연도는 선택한 계산에 쓰인 입력입니다.</p>'+
 keys.map(k=>{
 const rows=inputs.filter(r=>r[1]===k).sort((a,b)=>b[0]-a[0])
 return '<article><div class="tools"><b>'+k+' · '+rows.length+'건</b><select data-rule="'+k+'" aria-label="'+k+' 판정">'+[...new Set([status(k),'미검토','승인','보류','오류'])].map(v=>'<option>'+v+'</option>').join('')+'</select></div>'+
 rows.map(([year,,id,label,v,u])=>{
 const [factor,target]=units[u]??[1,u]
 return '<p>'+(!queue&&facts.includes(year+'/'+k)?'<strong>'+year+'</strong>':year)+'　'+esc(label)+' · <a target="_blank" rel="noreferrer" href="'+esc(source.sources[id])+'">'+esc(id)+' ↗</a><br>'+esc(v)+' '+u+' × '+factor+' → '+(v*factor).toLocaleString('ko-KR',{maximumFractionDigits:10})+' '+target+'</p>'
 }).join('')+'<textarea rows="2" placeholder="계정 메모 · 자동 저장" data-note="'+k+'">'+esc(book.memos[k]||'')+'</textarea>'+
 (book.history.some(r=>r.k===k)?'<details><summary>판정 이력</summary>'+book.history.filter(r=>r.k===k).slice().reverse().map(r=>'<p>'+esc(r.date)+' · '+esc(r.status)+'</p>').join('')+'</details>':'')+'</article>'
 }).join('')+'<details><summary>전처리 의도와 코드</summary>'+meta.rules.map(t=>'<p class="intent">'+esc(t.intent)+' <a target="_blank" href="'+esc(t.file)+'">'+esc(t.file)+'</a></p>').join('')+'</details>'
 $('#closeDrawer').onclick=()=>drawer.close()
 if(queue){
  book.last=key;desk.save()
  $('#jump').onchange=e=>openDrawer(y,e.target.value,true)
  const index=sorted.indexOf(key)
  const next=[...sorted.slice(index+1),...sorted.slice(0,index)].find(k=>status(k)==='미검토')
  $('#next').disabled=!next
  $('#next').onclick=()=>openDrawer(y,next,true)
 }
 drawer.oninput=e=>{
  const k=e.target.dataset.note
  if(k){book.last=k;book.memos[k]=e.target.value;desk.save();if($('#memoKey').value===k)$('#memoKey').onchange()}
 }
 drawer.onchange=e=>{
  const k=e.target.dataset.rule
  if(k){const pos=drawer.scrollTop;desk.decide(k,e.target.value);openDrawer(y,key,queue);drawer.scrollTop=pos}
 }
 if(!drawer.open)drawer.showModal()
 drawer.scrollTop=0
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-metric]')
 if(b)openDrawer(Number(b.dataset.year),b.dataset.metric)
})
audit()
run()
if(location.hash==='#desk')openDesk()
else if(location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView()
