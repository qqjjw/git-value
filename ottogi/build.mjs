/* @intent FY2016~2025 원문 표시와 결측을 보존한다. FY2025 손익은 DART 연결 원 단위로 교차 확인하고
더 정밀한 DART 값을 적용한다. 재무상태표 B는 백만 원으로, 주식 수 m은 백만 주로 읽는다.
단기투자는 별도 표시하고 기본 현금에 합산하지 않는다. */
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {project} from '../engine/projection.mjs'
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8')
const sheets=JSON.parse(read('source/statements.json')),dart=JSON.parse(read('../report/examples/peer007310.json'))
const years=Array.from({length:10},(_,i)=>'FY'+(2016+i))
let missing=0
for(const s of sheets){
 assert.deepEqual(s.years,years)
 for(const r of s.rows){assert.equal(r.cells.length,10);missing+=r.cells.filter(c=>c.missing).length}
}
assert.equal(missing,16)
const cell=(i,key)=>sheets[i].rows.find(r=>r.label===key).cells.at(-1)
function amount(key,suffix='B'){
 const c=cell(1,key)
 assert(!c.missing&&c.display.endsWith(suffix),key)
 const n=Number(c.display.slice(0,-1).replaceAll(' ',''))
 assert(Number.isFinite(n))
 return suffix==='B'?n*1000:n
}
const exact=key=>Number(dart.rows.find(r=>r.label.startsWith(key))['2025'].replaceAll(',',''))/1e6
const sales=exact('매출 ('),ebit=exact('영업이익')
assert.equal((sales/1e6).toFixed(1)+'T',cell(0,'Revenue').display)
assert.equal((ebit/1000).toFixed(1)+'B',cell(0,'Operating Income').display)
const data={currency:'KRW',year:2025,month:12,sales,ebit,quote:385000,shares:amount('Common Shares Outstanding','m'),
 cash:amount('Cash & Cash Equivalents'),minority:amount('Minority Interest'),
 debt:amount('Short-Term Debt')+amount('Current Portion of Long-Term Debt')+amount('Long-Term Debt'),
 reserve:0,rate:3,w:8,tax:25,incremental:12,growth:1.5,roic:9}
const model=project({...data,rate:.03,w:.08,tax:.25,incremental:.12,growth:.015,roic:.09})
assert(model.v)
console.log('007310',model.v.price,model.reverse)
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const tr=(cells,t='td')=>'<tr>'+cells.map(x=>'<'+t+'>'+esc(x)+'</'+t+'>').join('')+'</tr>'
const table=rows=>'<div class="scroll"><table><thead>'+tr(['계정',...years],'th')+'</thead><tbody>'+rows.map(r=>tr([r.label,...r.cells.map(c=>c.missing?'—':c.display)])).join('')+'</tbody></table></div>'
const page=`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>오뚜기 · 10년 재무와 DCF</title><script defer src="../contents.js"></script>
<style>body{margin:auto;max-width:1100px;background:#eff3ef;color:#14352e;font:15px/1.7 Arial,sans-serif;word-break:keep-all}main{background:white;padding:3%}h2{background:#143d35;color:white;font-size:17px;padding:6px 12px}a{color:#006654}form{display:flex;gap:12px;flex-wrap:wrap}input{width:74px;padding:6px}output{display:block;background:#edf6ef;padding:12px;margin:14px 0;font-weight:bold}.scroll{overflow:auto}table{border-collapse:collapse;width:100%;font:13px/1.6 Arial;white-space:nowrap}td,th{text-align:right;padding:6px;border-bottom:1px solid #cad7d0}th,td:first-child{background:#edf4ef}td:first-child,th:first-child{text-align:left;position:sticky;left:0;max-width:150px;white-space:normal}</style>
<main><b>VALUE RECORD　/　KRX 007310　/　FY2025</b><h1>오뚜기 · 반복 구매가 현금으로 남는가</h1>
<p>라면과 소스 등 가공식품은 반복 구매가 많고 판매가격과 원재료비의 차이가 이익에 미치는 영향을 추적하기 쉽다. AI 도입 효과 없이도 현금이 남는지 보기 위해 선정했다. <a href="#ledger">재무제표 3종 ↓</a></p>
${table([sheets[0].rows[0],sheets[0].rows[7],...[6,7,17].map(i=>sheets[2].rows[i])])}
<p>단위 B 십억원 · T 조원. 10년 중 3년은 잉여현금이 음수였다. 2025년 영업현금 2,189억원 중 설비투자 후 남은 금액은 337억원이다. 운전자본 유출 1,821억원이 반복되면 아래 정상화 추정치가 과대해질 수 있다. 향후 재고와 매출채권 회수가 관건이다.</p>
<p><b>2025년 말 기준 사후 평가</b> · <a href="${dart.defaults.source}">DART 연결 매출·영업이익</a>을 적용했다. <a href="https://m.stock.naver.com/front-api/external/chart/domestic/info?symbol=007310&requestType=1&startTime=20251229&endTime=20251231&timeframe=day">12월 30일 종가</a> 385,000원 기준이다. 주식 수 340만 주와 재무상태표는 반올림된 표시값이다. 차입금은 단기·유동성 장기·장기 합계다. 단기투자 2,544억원은 제외했고 현금 전액을 인정한 가정이다.</p>
<section id="dcf"></section><script type="application/json" id="dcf-input">${JSON.stringify(data)}</script><script type="module" src="../report/dcf.mjs"></script>
<section id="ledger"><h2>원문 검토 · 78계정 × 10년</h2><p>Alpha Spread · KRW · 괄호는 음수, — 는 결측 16칸. m은 백만 주, EPS는 원. 손익의 Net Income은 지배지분, 현금흐름표의 시작 이익은 연결 전체다. <a href="source/statements.json">표시값 및 출처</a> · <a href="build.mjs">전처리 코드</a></p>
${sheets.map((s,i)=>'<h3><a href="'+s.url+'">'+['손익계산서','재무상태표','현금흐름표'][i]+' ↗</a></h3>'+table(s.rows)).join('')}</section></main></html>`
if(process.argv.includes('--check'))assert.ok(read('index.html')===page)
else fs.writeFileSync(new URL('index.html',import.meta.url),page)

import {snapshot} from '../contents/snapshot.mjs'
const free=sheets[2].rows.find(r=>r.label==='Free Cash Flow')
snapshot('ottogi',free.cells.slice(-5).map((cell,i)=>{
 assert(!cell.missing&&/^\(?[\d.]+B\)?$/.test(cell.display))
 return [2021+i,Number(cell.display.replace('(','-').replace(/B\)?$/,''))*1000]
}),data)
