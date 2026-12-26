import {version,adjustEquity,offsets} from '../engine/valuation.mjs'
import {project} from '../engine/projection.mjs'

const data=JSON.parse(document.querySelector('#dcf-input').textContent)
const kr=data.currency==='KRW',symbol=kr?'₩':'$',unit=kr?'백만 원':'백만 USD'
const el=id=>document.getElementById(id)
const num=(n,k=2)=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:k,minimumFractionDigits:k}):'—'
const pct=n=>n==null?'—':num(100*n)+'%'
const fields=[
 ['rate','3년 매출 성장률'],['w','WACC'],['tax','세율'],['incremental','증분 ROIC'],
 ['growth','영구성장률'],['roic','안정기 ROIC'],['reserve','유보 현금']
]
const row=(cells,t='td')=>'<tr>'+cells.map(v=>'<'+t+'>'+v+'</'+t+'>').join('')+'</tr>'
el('dcf').innerHTML=`
 <h2>기업가치　/　공통 FCFF DCF v${version}</h2>
 <p>${data.year}년 ${data.month}월 말까지 최근 12개월 · ${unit}, 주식 수는 백만 주. 3년간 매출 성장률을 적용하고 영업마진은 최근 수준으로 유지한다. 이후 4년간 성장률과 증분 ROIC가 안정기 가정으로 수렴한다.</p>
 <details><summary>입력 근거 및 계산 규칙</summary>
 <p>매출 ${num(data.sales,3)} · 영업이익 ${num(data.ebit,3)} · 현금 등 ${num(data.cash,3)} · 차입금 ${num(data.debt,3)} · 비지배지분 ${num(data.minority,3)} · 주식 수 ${num(data.shares,6)} · 기준 주가 ${symbol}${num(data.quote)}</p>
 <p>추정 NOPAT = 매출 × 영업마진 × (1 − 세율). 순투자 = NOPAT 증가액 ÷ 증분 ROIC. FCFF = NOPAT − 순투자. 잔존가치는 안정기 재투자율을 반영한다. 기본 주주가치 = 영업가치 + 현금 등 − 유보 현금 − 차입금 − 비지배지분.</p>
 <a href="${kr?'#ledger':'audit.html'}">공시 원장</a> · <a href="build.mjs">입력 구성</a> · <a href="../engine/projection.mjs">영업 추정</a> · <a href="../engine/valuation.mjs">공통 계산 코드</a></details>
 <p><b>분석 가정</b>　아래 값은 시나리오 입력이며 WACC는 직접 지정한다. 추가 AI 효과는 기본 현금흐름에서 제외한다.</p>
 <form id="base">${fields.map(([key,label])=>`<label>${label} <input name="${key}" type="number" min="0" step="any" required ${Number.isFinite(data[key])?'value="'+data[key]+'"':''}> ${key==='reserve'?unit:'%'}</label>`).join('')}<button type="reset">가정 초기화</button></form>
 <output class="focus" id="value" aria-live="polite"></output>
 <div class="scroll"><table id="flows"></table></div>
 <p id="reverse"></p><div class="scroll"><table id="sensitivity"></table></div>
 <h2>AI 위험　/　주주가치 별도 조정</h2>
 <p>8년 차 이후 영구 현금흐름의 손실을 가정한다. 발생 확률과 손실률은 검증되지 않은 시험값이다.</p>
 <form id="risk"><label>발생 확률 <input name="prob" type="number" min="0" max="100" value="0" step="any" required> %</label><label>발생 시 손실률 <input name="loss" type="number" min="0" max="100" value="20" step="any" required> %</label><button type="button" id="stress">30% × 20% 시험</button><button type="reset">위험 끄기</button></form>
 <output class="focus" id="net"></output>`
const base=el('base'),risk=el('risk')
function update(){
 const input={...data}
 for(const [key] of fields)input[key]=base.elements[key].valueAsNumber/(key==='reserve'?1:100)
 const {v,x,error,reverse,normalized,sensitivity}=project(input)
 if(error){
  el('value').textContent='DCF 산출 불가 · '+error
  for(const key of ['flows','net','reverse','sensitivity'])el(key).textContent=''
  return
 }
 el('value').textContent='기본 주당가치 '+symbol+num(v.price)+' · 영업가치 '+num(v.ev)+' · 잔존가치 '+num(v.terminal)+' ('+pct(v.terminal/v.ev)+') · 안전마진 '+pct(v.mos)
 el('flows').innerHTML=row(['기간','매출','영업마진','NOPAT','순투자','FCFF','현재가치'],'th')+
  v.flows.map((r,i)=>row([r.year+(i<3?' 추정':' 전환'),num(r.sales),pct(r.margin),num(r.nopat),num(r.inv),num(r.fcff),num(r.discounted)])).join('')
 el('reverse').textContent='역산 DCF · 정상화 FCFF 추정액 '+num(normalized)+'에서 현재 주가가 요구하는 3년 연성장률 '+pct(reverse)+' (이후 즉시 영구성장). 아래 표는 주당가치 민감도('+symbol+').'
 el('sensitivity').innerHTML=row(['WACC / 영구성장률',...offsets.map(d=>pct(input.growth+d))],'th')+
  sensitivity.map((line,i)=>row([pct(input.w+offsets[i]),...line.map(p=>num(p?.price))])).join('')
 const net=adjustEquity(v,x,risk.elements.prob.valueAsNumber/100,risk.elements.loss.valueAsNumber/100)
 el('net').textContent=net?'기본 주주가치 '+num(v.equity)+' − AI 손실 '+num(net.loss)+' = '+num(net.equity)+' '+unit+' · 조정 주당가치 '+symbol+num(net.price):'확률과 손실률을 0~100%로 입력하세요.'
}
for(const form of [base,risk]){
 form.oninput=update
 form.onsubmit=e=>e.preventDefault()
 form.onreset=()=>setTimeout(update,0)
}
el('stress').onclick=()=>{risk.elements.prob.value=30;risk.elements.loss.value=20;update()}
update()
