import {thesis} from './thesis.mjs'
import {example} from './example.mjs'
import {runModel,runCases,scenario} from './model.mjs'
import {groups,statementsCSV} from './statements.mjs'
import {offsets} from '../engine/valuation.mjs'

const $=q=>document.querySelector(q)
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const json=x=>'<pre>'+esc(JSON.stringify(x,null,2))+'</pre>'
const fmt=(v,p=false)=>Number.isFinite(v)?(p?v*100:v).toLocaleString('en-US',{maximumFractionDigits:2,minimumFractionDigits:2})+(p?'%':''):'—'
const tabs=['가치평가 논점','산업·경제','경쟁사','제품','사업부','투하자본','재무제표','DCF','시나리오','검증','20년 추이']
const methods={units:'단가 × 판매량',market:'시장 수량 × 점유율',capacity:'생산능력 × 가동률',subscription:'유지 고객 + 신규 고객',platform:'거래액 × 수수료율',stores:'매장 수 × 방문량'}
const ratios=new Set('growth margin roic inc reinvestment share utilization gap take shareDelta occupied remaining marketGrowth spending gdpGrowth inflation materialGrowth realIncomeGrowth roi incremental w g mos reverse'.split(' '))
const formulas={
 growth:'당기 매출 ÷ 전기 매출 − 1',economicProfit:'세후영업이익 − 기초 투하자본 × WACC',
 external:'소속 제품 매출 합계',internal:'다른 사업부에 판매한 금액 합계',purchases:'다른 사업부에서 매입한 금액 합계',elimination:'전 사업부 내부매출 합계',
 nwc:'매출채권 + 재고 − 매입채무',capex:'유지 투자 + 성장 투자',delta:'기말 순운전자본 − 기초 순운전자본',
 ppe:'기초 순설비 + 설비투자 − 상각',cash:'기초 현금 + 영업현금 + 투자현금 + 재무현금',interest:'평균 차입금 × 이자율',
 taxes:'양수 세전이익 × 세율',debt:'기초 차입금 + 신규 차입 − 상환',openingCash:'전기 말 현금 또는 최초 기초 입력',
 peerPrice:'경쟁사 판매량 가중평균 단가, 판매량이 없으면 시장 단가',marketGrowth:'시장 수량의 전년 대비 변화율',supply:'자사와 경쟁사 공급능력 합계',occupied:'경쟁사 점유율 합계',remaining:'1 − 경쟁사 점유율 − 자사 점유율',
 unserved:'수요 − 판매량',gap:'(매출 − 시장 기준 매출) ÷ 시장 기준 매출',breakEvenUnits:'현지 고정비 ÷ (단가 × 매출 인식률 − 단위원가)',
 market:'인구 ÷ 가구원 수 × 침투율 × 구매빈도 × (1 − 대체율)',marketValue:'시장 수량 × 시장 단가 × 환율',
 price:'전년 가격 × (1 + 가격 증감률 + 물가와 경쟁사 가격 상승률의 가중평균)',units:'수요, 공급능력, 경쟁사를 제외한 시장 잔량 중 최솟값',
 utilization:'판매량 ÷ 공급능력',share:'판매량 ÷ 시장 수량',gross:'판매량 × 단가 × 환율',benchmark:'시장 수량 × 계획 점유율 × 시장 단가 × 환율 × 수수료율',
 variable:'판매량 × 단위 원가 × 환율',contribution:'매출 − 변동비',profit:'공헌이익 − 제품 고정비',
 sales:'사업부 매출 합계 − 내부 매출',ebitda:'매출 − 변동비 − 제품 고정비 − 사업부 공통비 − 본사비',ebit:'EBITDA − 감가상각비',
 margin:'영업이익 ÷ 매출',nopat:'영업이익 − 양수 영업이익 × 세율',inv:'설비투자 − 상각비 + 운전자본 증가',
 fcff:'세후영업이익 − 순재투자',capital:'순설비 + 순운전자본',roic:'세후영업이익 ÷ 기초 투하자본',inc:'세후영업이익 증가액 ÷ 전년 순재투자',reinvestment:'순재투자 ÷ 세후영업이익',
 cfo:'순이익 + 감가상각비 − 운전자본 증가',cfi:'−설비투자',cff:'차입 − 상환 − 배당 − 자사주 매입',closingCash:'기초현금 + 영업현금 + 투자현금 + 재무현금',
 assets:'현금 + 매출채권 + 재고 + 순설비',liabilities:'차입금 + 매입채무',netIncome:'세전이익 − 법인세',pretax:'영업이익 − 이자비용',
 discounted:'FCFF ÷ (1 + WACC) ^ 경과 연수',w:'(무위험금리 + β × 시장 위험 프리미엄) × 자기자본 비중 + 세후 차입비용 × 부채 비중',
 pv:'명시 추정기와 전환기의 할인 FCFF 합계',terminal:'정상 FCFF ÷ (WACC − 영구성장률) ÷ (1 + WACC) ^ 할인 기간',
 ev:'추정·전환기 현재가치 + 잔존가치 현재가치',equity:'영업가치 + 가용현금 − 차입금 − 비지배지분',mos:'1 − 기준가 ÷ 주당가치',
 reverse:'기준가에 도달하는 10년 FCFF 연평균 성장률 역산',normalized:'마지막 NOPAT × (1 + g) × (1 − g ÷ 안정기 ROIC)'
}
let original,base,data,result,comparison,name,source,product,segment,year,tab=0,metric='sales',traces=[],editYear=0
const prod=r=>r.products.find(p=>p.id===product)
const seg=r=>r.segments.find(s=>s.id===segment)
const period=r=>(r.actual?data.history:data.forecast).find(p=>p.year===r.year)
const select=(id,values,chosen)=>`<select aria-label="${id}" id="${id}">${values.map(v=>{
 const [k,label]=Array.isArray(v)?v:[v,v]
 return `<option value="${esc(k)}" ${k===chosen?'selected':''}>${esc(label)}</option>`
}).join('')}</select>`
function trace(label,key,value,context,rule,display){
 if(!Number.isFinite(value))return '—'
 const index=traces.push(()=>`<h2>${esc(label)} · ${fmt(value,ratios.has(key))}</h2><p>${esc(rule||formulas[key]||'해당 기간 입력과 계산 내역 참조')}</p><h3>${esc(key)} = ${value}</h3>${json(context())}`)-1
 return `<button data-trace="${index}">${display||fmt(value,ratios.has(key))}</button>`
}
const table=(head,rows)=>`<div class="scroll"><table><thead><tr>${head.map(h=>'<th>'+h+'</th>').join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
function series(title,spec,get=r=>r,context=r=>({finance:r.finance,reported:period(r).reported,segments:r.segments}),rules={},rows=result.rows){
 const items=spec.split(' '),lines=[]
 for(let i=0;i<items.length;i+=2){
  const k=items[i],label=items[i+1]
  lines.push('<tr><th>'+label+'</th>'+rows.map((r,j)=>{
   const o=get(r),tag=r.actual?'A':r.actual===false||j<10?'E':'T'
   const detail=()=>({year:r.year,basis:r.basis,values:o,previous:j?get(rows[j-1]):r.actual?data.opening:null,input:context(r),tax:data.valuation.tax,wacc:result.valuation.w})
   const observed=r.actual&&o.method&&['price','units','unitCost'].includes(k)
   return `<td class="${r.year===year?'focus':r.actual?'':'future'}">${trace(r.year+tag+' · '+title+' · '+label,k,o[k],detail,observed?'실적 입력값':rules[k])}</td>`
  }).join('')+'</tr>')
 }
 return '<h3>'+esc(title)+'</h3>'+table(['항목',...rows.map((r,i)=>r.year+(r.actual?'A':r.actual===false||i<10?'E':'T'))],lines)
}
const valuationRules={price:'지분가치 × 단위 배율 ÷ 주식 수',g:'안정기 영구성장률 입력',adjusted:'(지분가치 − AI 기대손실) × 단위 배율 ÷ 주식 수',risk:'잔존가치 현재가치 × 발생 확률 × 손실률',quote:'입력한 기준 주가'}
function val(label,k,stat=false){
 const v=result.valuation,n=({adjusted:v.option.price,risk:v.option.loss,quote:v.inputs.quote})[k]??v[k]
 const btn=trace(label,k,n,()=>v,valuationRules[k],stat?label+'<b>'+fmt(n,ratios.has(k))+'</b>':null)
 return stat?btn:`<tr><th>${label}</th><td>${btn}</td></tr>`
}
function overview(){
 const rows=result.rows,r=rows.find(x=>x.year===year),p=prod(r),s=r.segments.find(t=>t.id===p.segment)
 const metrics={sales:'연결 매출',ebit:'영업이익',fcff:'FCFF',margin:'영업이익률',roic:'ROIC',inv:'순재투자'}
 const vs=rows.map(x=>x[metric]),hi=Math.max(0,...vs),lo=Math.min(0,...vs),scale=70/(hi-lo||1),zero=15-lo*scale
 const chart=rows.map((x,i)=>{
  const n=vs[i],height=Math.abs(n)*scale,bottom=zero+Math.min(n,0)*scale
  return `<button data-year="${x.year}" class="${year===x.year?'focus':''}" title="${x.year} · ${fmt(n,ratios.has(metric))}"><strong style="bottom:${bottom+height+1}%">${n==null?'—':ratios.has(metric)?(n*100).toFixed(1)+'%':Number(n.toPrecision(4))}</strong><i style="bottom:${bottom}%;height:${height}%"></i><span>${String(x.year).slice(-2)}${x.actual?'A':'E'}</span></button>`
 }).join('')
 const path=[['시장 수량',p.market,1],['판매량',p.units,3],['제품 매출',p.sales,3],['사업부 외부매출',s.external,4],['연결 매출',r.sales,6],['연결 FCFF',r.fcff,5]]
 return `<div class="row"><h2>20년 추이</h2>${select('metric',Object.entries(metrics),metric)}</div>
 <div class="row note"><span>${rows[0].year}–${rows[9].year} 실적 A</span><span>${rows[10].year}–${rows[19].year} 추정 E</span></div>
 <div class="chart">${chart}</div>
 <div class="row"><h2>${year}년 매출과 현금흐름</h2>${productPicker()}</div>
 <div class="trail">${path.map(([l,n,t])=>`<button data-tab="${t}">${l} ↗<b>${fmt(n)}</b></button>`).join('')}</div>
 <p class="note">막대를 눌러 연도를 선택하세요. ${esc(p.id)}은 ${esc(p.segment)}에 포함됩니다. 사업부와 연결 수치에는 다른 제품도 포함됩니다.</p>
 ${series('핵심 지표','sales 매출 growth 성장률 ebit 영업이익 margin 영업이익률 roic ROIC inv 순재투자 fcff FCFF')}`
}
const productPicker=()=>select('product',result.rows[0].products.map(p=>[p.id,p.id+' · '+methods[p.method]]),product)

function operations(){
 const r=result.rows[0],p=prod(r),region=p.region
 const detail=x=>({product:period(x).products[product],region:x.regions[region],previous:result.rows[result.rows.indexOf(x)-1]?.products.find(t=>t.id===product)})
 const top=`<div class="row"><h2>${tabs[tab]} · ${esc(region)} / ${esc(p.segment)}</h2>${productPicker()}</div>`
 if(tab===1)return top+series('지역 경제','population 인구 householdSize 가구원 income 소득 spending 소비성향 gdpGrowth GDP성장률 inflation 물가상승률 materialGrowth 원재료상승률 fx 환율',x=>x.regions[region],detail)+
 series('산업 수요','market 시장수량 marketGrowth 시장성장률 marketValue 시장금액 supply 공급능력 occupied 경쟁사점유율 remaining 잔여점유율 realIncomeGrowth 실질소비증가율',prod,detail)
 if(tab===2)return top+'<p class="note">선택 제품의 독립 시장 기준 · 가격과 경쟁사 금액은 현지 통화</p>'+
 series('자사','price 판매단가 peerPrice 경쟁가중단가 share 수량점유율 utilization 가동률',prod,detail)+
 p.peers.map(a=>series(a.key,'price 단가 share 점유율 units 수량 capacity 생산능력 utilization 가동률 sales 매출 margin 영업이익률 capex 투자 capital 투하자본 roic ROIC',x=>prod(x).peers.find(t=>t.key===a.key),detail,{price:'경쟁사 입력 단가',share:'경쟁사 입력 점유율',units:'시장 수량 × 경쟁사 점유율',sales:'수량 × 단가 × 적용 수수료율',margin:'경쟁사 영업이익률 입력'})).join('')
 if(tab===3)return top+'<p class="note">단가·단위원가는 현지 통화, 매출·비용은 표시 통화입니다. 실적 단가와 판매량은 관측값을 사용합니다.</p>'+
 series('수요와 수익성','market 시장수량 price 단가 demand 수요 capacity 공급한도 units 판매량 unserved 미충족수요 share 점유율 utilization 가동률 fx 환율 gross 총거래액 take 매출인식률 sales 매출 benchmark 시장기준매출 gap 괴리율 unitCost 단위원가 variable 변동비 contribution 공헌이익 fixed 고정비 profit 제품이익 breakEvenUnits 손익분기수량',prod,detail,{sales:'판매량 × 단가 × 환율 × 매출 인식률'})
 return `<div class="row"><h2>사업부별 손익과 투자</h2>${select('segment',r.segments.map(t=>t.id),segment)}</div>`+
 series(segment,'external 외부매출 internal 내부매출 purchases 내부매입 sales 매출 contribution 공헌이익 overhead 공통비 ebitda EBITDA da 상각비 ebit 영업이익 margin 영업이익률 nwc 운전자본 maintenance 유지투자 expansion 성장투자 construction 건설중자산 capex 설비투자 capital 투하자본 inv 순재투자 fcff FCFF roic ROIC',seg,x=>({plan:period(x).segments[segment],products:x.products.filter(t=>t.segment===segment),transfers:x.transfers,projects:data.projects}),{sales:'외부매출 + 내부매출',contribution:'매출 − 변동비 − 내부매입',ebitda:'공헌이익 − 고정비 − 사업부 공통비'})+
 series('연결 조정','elimination 내부거래제거 sales 연결매출 ebit 연결영업이익')
}
function dcf(){
 const v=result.valuation
 const list=[['할인현금흐름 PV','pv'],['정상 FCFF','normalized'],['잔존가치 PV','terminal'],['영업가치','ev'],['지분가치','equity'],['기존 DCF','price'],['내재 FCFF 성장률','reverse'],['AI 기대손실','risk'],['AI 차감 후 주당가치','adjusted']]
 return `<div class="grid"><div><h2>영업가치에서 주당가치까지</h2>${table(['계정',esc(data.currency)],list.map(a=>val(...a)))}
 <p class="note">AI 손실은 잔존가치 현재가치에 확률과 손실률을 곱해 지분가치에서 한 번만 차감합니다.</p></div>
 <div><h2>주당가치 민감도</h2>${table(['WACC ＼ g',...offsets.map(o=>fmt(v.g+o,true))],v.sensitivity.map((line,i)=>'<tr><th>'+fmt(v.w+offsets[i],true)+'</th>'+line.map((n,j)=>`<td class="${i===2&&j===2?'focus':''}">${trace('민감도','price',n,()=>({wacc:v.w+offsets[i],growth:v.g+offsets[j],inputs:v.inputs}),valuationRules.price)}</td>`).join('')+'</tr>'))}
 <p>가용현금 ${fmt(v.inputs.cash)} · 차입금 ${fmt(v.inputs.debt)} · 비지배지분 ${fmt(v.inputs.minority)}</p><p class="note">가운데가 현재 가정입니다. 계산이 성립하지 않는 조합은 — 로 표시합니다.</p></div></div>`+
 series('할인 일정 · E 명시 추정 / T 안정기 전환','sales 매출 margin 영업이익률 nopat NOPAT inv 순재투자 fcff FCFF discounted 현재가치',x=>x,()=>v.inputs,{sales:'명시 추정 이후에는 매출 성장률이 영구성장률로 수렴',margin:'명시 추정 이후에는 안정기 마진으로 수렴',inv:'명시 추정기 설비투자 − 상각 + 운전자본 증가, 전환기 NOPAT 변화 ÷ 증분 수익률'},v.flows)
}
const labels={rf:'무위험금리',beta:'베타',growth:'영구성장률',roic:'안정기 ROIC',margin:'정상 마진',tax:'법인세율',erp:'주식 위험 프리미엄',kd:'차입 비용',debt_weight:'부채 비중',severity:'AI 손실률',probability:'AI 발생 확률',quote:'기준가',fade:'전환 기간'}
function paths(o,prefix=[]){
 return Object.entries(o).flatMap(([k,v])=>typeof v==='number'&&k!=='year'?[prefix.concat(k)]:v&&typeof v==='object'?paths(v,prefix.concat(k)):[])
}
const root=d=>editYear?d.forecast[editYear-1]:d.valuation
const field=()=>paths(root(base))[$('#field').selectedIndex]
function editor(){
 const options=paths(root(base)).map((p,i)=>[i,labels[p.join('.')]||p.join('.')])
 return `<div class="tools">${select('editYear',[[0,'가치평가'],...base.forecast.map((r,i)=>[i+1,r.year+'년 추정'])],editYear)}
 ${select('field',options,0)}<input type="number" step="any" aria-label="수정값" id="amount"><button class="active" id="apply">변경 적용</button></div>`
}
function cases(){
 return `<h2>기준 입력 수정</h2><p class="note">비율은 소수로 입력하세요. 예를 들어 0.03은 3%입니다. 변경 후 각 조합의 충격을 다시 적용합니다.</p><br>${editor()}
 <h3>동일 기준에서 비교</h3>${table(['시나리오','영업가치','주당가치','기준 대비','경고'],[...[[ '',comparison.valuation,0,comparison.warnings.length]],...comparison.cases.map(c=>[c.name,c,c.change,c.warnings])].map(([k,v,delta,w])=>`<tr class="${name===k?'focus':''}"><th><button data-case="${esc(k)}">${esc(k||'기준')}</button></th><td>${fmt(v.ev)}</td><td>${fmt(v.price)}</td><td>${fmt(delta)}</td><td>${w}</td></tr>`))}
 <details><summary>변경 경로와 적용 기간</summary>${json({cases:data.cases,shocks:data.shocks})}</details>`
}
function audit(){
 const review=thesis(result)
 return `<h2>검증 결과 · ${esc(result.status)}</h2>
 <p class="issue">전환기 별도 점검 · 최소 투하자본 ${fmt(review.minimum)} · 안정기 필요 자본 ${fmt(review.required)} · 기존 기말 자본 ${fmt(review.balance)}</p>
 <p>과거 10년의 입력 재무제표 대사와 20년의 자산·부채·자본 및 FCFF 등식 검사를 통과했습니다. 원자료의 진위와 미래 가정의 타당성은 별도 검토 대상입니다.</p>
 ${table(['경로','검토 사유'],result.warnings.map(w=>`<tr><th>${esc(w.path)}</th><td>${esc(w.issue)}</td></tr>`))}
 <h3>연도별 근거 · 입력과 결과</h3>${result.rows.map(r=>`<details data-year-detail="${r.year}"><summary>${r.year} · ${esc(r.basis)}</summary></details>`).join('')}
 <details><summary>프로젝트와 가치평가 가정</summary>${json({projects:data.projects,valuation:data.valuation})}</details>`
}
function panel(){
 if(tab===0)return memo()
 if(tab===10)return overview()+result.warnings.slice(0,2).map(w=>'<p class="issue">'+esc(w.path)+' · '+esc(w.issue)+'</p>').join('')
 if(tab<5)return operations()
 if(tab===5)return series('자본 배분과 현금 회수',groups[3][2])+
 table(['사업부','추정기 첫 영업흑자','누적 순재투자','누적 FCFF'],result.drivers.map(d=>`<tr><th>${esc(d.id)}</th><td>${d.firstPositiveYear??'—'}</td><td>${fmt(d.cumulativeInvestment)}</td><td>${fmt(d.cumulativeFCFF)}</td></tr>`))
 if(tab===6)return groups.slice(0,3).map(([key,title,spec])=>series(title,spec,r=>r[key],r=>({reported:period(r).reported?.[key],finance:r.finance,segments:r.segments}))).join('')
 if(tab===7)return dcf()
 if(tab===8)return cases()
 return audit()
}
function render(){
 traces=[]
 const a=result.rows
 $('#title').textContent=source
 $('#period').textContent='10 + 10   /   '+a[0].year+' — '+a.at(-1).year+'   ·   '+result.currency+'   /   '+(source==='가상 복합기업'?'백만 단위':'입력 단위')+'  ·  주당 별도'
 $('#controls').innerHTML='시나리오 '+select('case',[['','기준'],...Object.keys(base.cases)],name)+' 연도 '+select('year',a.map(r=>[r.year,r.year+(r.actual?'A':'E')]),year)+
 `<button id="warning" data-tab="9">${{hold:'판단 보류',review:'검토 필요',calculated:'계산 완료'}[result.status]} · ${result.warnings.length}건 ↗</button>`
 $('#summary').innerHTML=tab===0?'':'<div class="stats">'+[['기존 DCF','price'],['기준가','quote'],['기존 안전마진','mos'],['WACC','w'],['영구성장률','g']].map(([l,k])=>val(l,k,true)).join('')+'</div>'
 $('nav').innerHTML=tabs.map((label,i)=>`<button data-tab="${i}" ${tab===i?'aria-current="page"':''}>${label}</button>`).join('')
 $('#body').classList.toggle('memo',tab===0)
 $('#body').innerHTML=panel()+'<p class="note">표의 수치를 누르면 근거를 볼 수 있습니다. — 는 산출 불가입니다.</p>'
 if(tab===8)showAmount()
 for(const box of document.querySelectorAll('.scroll')){
  const cell=box.querySelector('td.focus')
  if(cell)box.scrollLeft=cell.offsetLeft-box.offsetLeft-box.clientWidth/2
 }
}
function showAmount(){
 $('#amount').value=field().reduce((o,k)=>o[k],root(base))
}
function calculate(input,choice='',init=false){
 const all=runCases(input)
 const applied=choice?scenario(input,input.cases[choice]):input
 const current=choice?runModel(applied):all
 if(init){
  original=input
  product=current.rows[0].products[0].id
  segment=current.rows[0].segments[0].id
  year=input.baseYear+1
  tab=editYear=0
 }
 base=input
 name=choice
 comparison=all
 data=applied
 result=current
 $('[role=alert]').hidden=true
 render()
}
function reject(error){
 const alert=$('[role=alert]')
 alert.hidden=false
 alert.textContent='변경 거부 · '+error.message+' · 아래는 직전 유효 결과입니다.'
 alert.scrollIntoView({block:'nearest'})
}
function download(filename,text){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([text],{type:'application/octet-stream'}))
 a.download=filename
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
document.addEventListener('toggle',e=>{
 const year=Number(e.target.dataset.yearDetail)
 if(year&&e.target.open&&!e.target.querySelector('pre')){
  const row=result.rows.find(r=>r.year===year)
  e.target.insertAdjacentHTML('beforeend',json({input:period(row),result:row}))
 }
},true)
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(!b)return
 const d=b.dataset
 try{
  if('trace' in d){
   $('article').innerHTML=traces[d.trace]()
   $('dialog').showModal()
   $('dialog').scrollTop=0
  }
  if(b.id==='driver'){product=d.product;segment=prod(result.rows[0]).segment;tab=3;render();$('nav').scrollIntoView()}
  if('tab' in d){tab=+d.tab;if(b.closest('.trail'))segment=prod(result.rows[0]).segment;render();$('nav').scrollIntoView({block:'nearest'})}
  if('year' in d){year=+d.year;render()}
  if('case' in d)calculate(base,d.case)
  if(b.id==='open')$('#file').click()
  if(b.id==='csv')download('statements.csv',statementsCSV(result))
  if(b.id==='save')download('input.json',JSON.stringify(base,null,2))
  if(b.id==='reset')calculate(original,'',true)
  if(b.id==='apply'){
   const copy=structuredClone(base),p=field(),key=p.pop(),n=$('#amount').valueAsNumber
   if(!Number.isFinite(n))throw Error('숫자를 입력하세요')
   p.reduce((o,k)=>o[k],root(copy))[key]=n
   const selected=$('#field').selectedIndex
   calculate(copy,name)
   $('#field').selectedIndex=selected
   showAmount()
  }
 }catch(error){reject(error)}
})
document.addEventListener('change',async e=>{
 const {id,value,files}=e.target
 try{
  if(id==='file'&&files.length){
   const f=files[0],input=JSON.parse(await f.text())
   calculate(input,'',true)
   source=f.name
   render()
  }
  if(id==='case')calculate(base,value)
  if(id==='year'){year=+value;if(tab===0)tab=10;render()}
  if(id==='product'){product=value;segment=prod(result.rows[0]).segment;render()}
  if(id==='segment'){segment=value;render()}
  if(id==='metric'){metric=value;render()}
  if(id==='editYear'){editYear=+value;render()}
  if(id==='field')showAmount()
 }catch(error){reject(error)}
 finally{if(id==='file')e.target.value=''}
})
const payload=JSON.parse($('#payload')?.textContent??'null')
source=payload?.source??'가상 복합기업'
calculate(payload?.input??example(),payload?.choice,true)

function memo(){
 const v=result.valuation,x=v.inputs,t=thesis(result),a=t.adjusted
 const rows=result.rows,b=rows[9],last=rows[19],pct=n=>fmt(n,true)
 const cagr=(lo,hi,n)=>lo>0&&hi>0?(hi/lo)**(1/n)-1:null
 const divisions=last.segments.map(s=>({
  id:s.id,delta:s.external-b.segments.find(k=>k.id===s.id).external
 })).sort((u,z)=>z.delta-u.delta)
 const lead=divisions[0]
 const driver=last.products.filter(p=>p.segment===lead.id).map(p=>{
  const prior=b.products.find(k=>k.id===p.id)
  return {p,prior,delta:p.sales-prior.sales}
 }).sort((u,z)=>z.delta-u.delta)[0]
 const {p,prior}=driver
 const risk=t.original.length&&t.minimum<0?'기존 DCF의 투하자본이 음수입니다':result.status==='hold'?'자금 조달과 지분가치를 먼저 확인하세요':'가치평가의 전제'
 const title=!a?'안정기 자본을 검토할 수 있습니까?':t.implied!=null?
  `기준가 ${fmt(x.quote)} ${esc(data.currency)}에 필요한 안정기 영업이익률은 <em>${pct(t.implied)}</em>입니다.`:
  '안정기 마진만으로 기준가를 설명하기 어렵습니다.'
 const amount=(label,n,why,ctx)=>trace(label,'amount',n,()=>ctx,why,`${label}<b>${fmt(n)}</b>`)
 const gaps=`<div class="brief"><small>VALUATION NOTE &nbsp; / &nbsp; ${result.baseYear} · ${esc(name||'기준')} 시나리오</small>
 <h2>${title}</h2>
 <p>${a?`추정 마지막 해의 영업이익률은 ${pct(last.margin)}입니다. 이후 ${x.fade}년 동안 ${pct(x.margin)}로 수렴하고 안정기 투하자본수익률이 ${pct(x.roic)}라면 주당가치는 ${fmt(a.price)} ${esc(data.currency)}입니다.`:'전환 기간이 없거나 기초 투하자본이 양수가 아니므로 대안 계산을 생략합니다.'}</p>
 <div class="stats">${val('기존 DCF','price',true)}${val('기준가','quote',true)}
 ${a?amount('필요 자본 반영',a.price,'(10년 PV + 전환기 PV + 잔존가치 PV + 가용현금 − 차입금 − 비지배지분) × 배율 ÷ 주식 수',{...a,inputs:x}):val('WACC','w',true)}
 ${a?amount('기준가와 차이',a.price-x.quote,'필요 자본 반영 주당가치 − 기준가',{price:a.price,quote:x.quote}):val('영구성장률','g',true)}</div>
 </div>`
 const story=`<div class="chapter"><small>01 &nbsp; / &nbsp; 사업 가설</small><h2>무엇이 성장을 만드는가?</h2>
 <p>연결 매출은 ${rows[0].year}년부터 ${b.year}년까지 연 ${pct(cagr(rows[0].sales,b.sales,9))} 성장했습니다. 앞으로 10년간 연 ${pct(cagr(b.sales,last.sales,10))} 성장을 가정합니다. ${esc(lead.id)}의 외부 매출 변화가 ${fmt(lead.delta)}로 가장 큽니다.</p>
 <p>이 부문에서 매출 증감액이 가장 큰 제품은 ${esc(p.id)}입니다. ${methods[p.method]} 모형에서 판매량은 ${fmt(prior.units)}에서 ${fmt(p.units)}, 현지 단가는 ${fmt(prior.price)}에서 ${fmt(p.price)}로 변합니다.</p>
 <button id="driver" data-product="${esc(p.id)}">제품 가정 확인 ↗</button>
 <h3>성장을 위해 지불하는 비용</h3>
 ${table(['항목',b.year+'A',last.year+'E','안정기'],[['매출',fmt(b.sales),fmt(last.sales),'연 '+pct(v.g)],['영업이익률',pct(b.margin),pct(last.margin),pct(x.margin)],['ROIC',pct(b.roic),pct(last.roic),pct(x.roic)],['재투자율',pct(b.reinvestment),pct(last.reinvestment),pct(v.g/x.roic)]].map(([l,...ns])=>'<tr><th>'+l+'</th>'+ns.map(n=>'<td>'+n+'</td>').join('')+'</tr>'))}
 <p>안정기 ROIC와 WACC(${pct(v.w)})의 차이는 ${fmt((x.roic-v.w)*100)}%p입니다. ${x.roic>v.w?'경쟁사가 진입한 뒤에도 이 차이가 지속될 근거가 필요합니다.':'자본비용을 초과하는 수익을 가정하지 않습니다.'}</p>
 <button data-tab="2">경쟁사 대조 ↗</button> <button data-tab="10">20년 추이 ↗</button></div>`
 const path=[{year:last.year,capital:last.capital},...t.original]
 const chart=a?capitalChart(path,[path[0],...a.flows]):''
 const capital=`<div class="chapter"><small>02 &nbsp; / &nbsp; 재투자 검증</small><h2>${risk}</h2>
 <p>기존 산식은 전환기 이익 변화를 증분 수익률로 나눕니다. 투하자본이 ${fmt(last.capital)}에서 ${fmt(t.balance)}로 변합니다. 안정기 ROIC를 전체 자본에 적용하면 ${fmt(t.required)}가 필요합니다.</p>
 ${chart}
 <p class="note">대안은 자본/매출 비율을 전환 기간에 걸쳐 균등하게 조정합니다. 안정기 첫해 세후영업이익을 ROIC로 나눠 목표 자본을 구했습니다. 두 방식 모두 추정 10년의 현금흐름은 같습니다.</p>
 <button data-tab="9">모델 경고 ${result.warnings.length}건 ↗</button> <button data-tab="7">기존 DCF ↗</button></div>`
 return gaps+'<div class="pair">'+story+capital+'</div>'+(a?challenge(t,x):'')+
 `<div class="sources">평가 방법 참고 · Aswath Damodaran, NYU Stern &nbsp;
 <a href="https://pages.stern.nyu.edu/~adamodar/New_Home_Page/valuationtools.html" target="_blank" rel="noreferrer">Valuation Toolkit</a> ·
 <a href="https://pages.stern.nyu.edu/~adamodar/New_Home_Page/valquestions/stablegrowthrate.htm" target="_blank" rel="noreferrer">The Stable Growth Rate</a>
 <p>자본 전환 경로와 역산 방식은 이 보고서의 가정입니다. 기준가는 입력값이며 두 평가 모두 AI 조정 전입니다.</p></div>`
}
function capitalChart(before,after){
 const all=[...before,...after].map(f=>f.capital)
 const lo=Math.min(0,...all),hi=Math.max(1,...all)
 const y=n=>12+134*(hi-n)/(hi-lo),x=i=>25+322*i/(before.length-1)
 function line(rows,color){
  return `<polyline fill="none" stroke="${color}" stroke-width="3" points="${rows.map((f,i)=>x(i)+','+y(f.capital)).join(' ')}"/>`+
  rows.map((f,i)=>`<circle cx="${x(i)}" cy="${y(f.capital)}" r="3" fill="${color}"><title>${f.year} · ${fmt(f.capital)}</title></circle>`).join('')+
  `<text x="355" y="${y(rows.at(-1).capital)+4}" fill="${color}">${fmt(rows.at(-1).capital)}</text>`
 }
 return `<h3>전환기 말 투하자본</h3><div class="legend">● 필요 자본 반영　<span>● 기존 DCF</span></div>
 <svg viewBox="0 0 448 182" role="img" aria-label="기존 및 대안의 연도별 투하자본"><path d="M25 ${y(0)}H347" stroke="#809798" stroke-dasharray="4 4"/>
 ${line(before,'#ad491e')}${line(after,'#006859')}
 ${before.map((f,i)=>i===0||i===before.length-1||i%Math.ceil(before.length/6)===0&&i<before.length-2?`<text x="${x(i)}" y="170" text-anchor="middle">${f.year}</text>`:'').join('')}</svg>`
}


function challenge(t,x){
 const a=t.adjusted
 const tests=[['현재 가정',a],['초과수익 소멸 · ROIC = WACC',t.noMoat],['WACC 1%p 상승',t.higherRisk],['안정기 마진 = 기준연도 마진',t.flatMargin]]
 return `<div class="pair challenge"><div class="chapter"><small>03 &nbsp; / &nbsp; 반증 조건</small><h2>어떤 가정이 판단을 바꾸는가?</h2>
 ${table(['독립적으로 변경','주당가치','기준가 대비'],tests.map(([l,d])=>`<tr><th>${l}</th><td>${d?trace(l,'amount',d.price,()=>d,'필요 자본을 반영한 DCF에서 해당 조건만 바꾼 결과'):'—'}</td><td>${d?fmt(d.price/x.quote-1,true):'—'}</td></tr>`))}
 <p>다른 조건을 유지하면 안정기 마진 1%p 상승 시 주당가치는 ${fmt(t.slope/100)}만큼 변합니다. 안정기 마진만 바꿔 주당가치가 기준가와 같아지는 지점을 찾습니다. 0% 초과 100% 이하의 해만 표시합니다.</p>
 <p class="note">기존 DCF 탭의 FCFF 성장률 역산은 일정 성장 경로를 가정하는 별도 계산입니다.</p></div>
 <div class="chapter"><small>04 &nbsp; / &nbsp; 가정 실험</small><h2>내 가정으로 다시 평가하기</h2>
 <form id="reprice">${[['quote','기준가'],['margin','안정기 마진 (%)'],['roic','안정기 ROIC (%)'],['growth','영구성장률 (%)']].map(([k,l])=>`<label>${l}<input name="${k}" type="number" step="any" required value="${Number((x[k]*(k==='quote'?1:100)).toPrecision(13))}"></label>`).join('')}
 <button class="active">가치 다시 계산</button></form>
 <p class="note">기준 입력을 변경하며 모든 시나리오에 적용됩니다. 안정기 성장률은 WACC 및 ROIC보다 낮아야 합니다.</p></div></div>
 <details class="bridge"><summary>필요 자본 반영 DCF · 연도별 근거와 주당가치 계산</summary>
 ${table(['전환기','NOPAT','기말 자본','순재투자','FCFF','현재가치'],a.flows.map(f=>'<tr><th>'+f.year+'</th>'+['nopat','capital','inv','fcff','discounted'].map(k=>'<td>'+fmt(f[k])+'</td>').join('')+'</tr>'))}
 <p>10년 현재가치 ${fmt(a.pv10)} + 전환기 ${fmt(a.transition)} + 잔존가치 ${fmt(a.terminal)} = 영업가치 ${fmt(a.ev)}<br>
 가용현금 ${fmt(x.cash)}을 더하고 차입금 ${fmt(x.debt)}과 비지배지분 ${fmt(x.minority)}을 차감한 지분가치 ${fmt(a.equity)} × 배율 ${x.unitScale} ÷ 주식 수 ${fmt(x.shares)} = ${fmt(a.price)}</p></details>`
}
document.addEventListener('submit',e=>{
 if(e.target.id!=='reprice')return
 e.preventDefault()
 try{
  const copy=structuredClone(base)
  for(const [key,n] of new FormData(e.target))copy.valuation[key]=Number(n)/(key==='quote'?1:100)
  calculate(copy,name)
  $('.brief').scrollIntoView({block:'start'})
 }catch(error){reject(error)}
})
