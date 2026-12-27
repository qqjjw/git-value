// 기업별 논점은 분석 의견이다. 실적·시세·가치는 빌드가 검증한 데이터만 사용한다.
const briefs={
 nongshim:['브랜드가 원가 상승을 판매가에 반영하고 해외 매출이 이익으로 이어진다.','가격 인상 후 물량 감소와 해외 증설 비용이 이익을 잠식할 수 있다.','판매량 대용치와 실제 출하량을 대조하고 금융상품의 사용 제한을 주석에서 확인한다.','연결 공시 · 판매량과 유지투자 추정 · 사후 평가'],
 ottogi:['반복 구매와 유통망이 원가 변동에도 현금 창출을 지탱한다.','재고와 매출채권에 현금이 계속 묶이면 회계이익이 늘어도 주주에게 남지 않는다.','다음 결산의 재고·채권 증감과 영업현금을 함께 본다.','반올림 재무표 · 손익 일부 DART 대조 · 사후 평가'],
 cprt:['보험사 물량과 인허가 부지가 경매망의 가격 결정력을 지킨다.','사고차 공급 감소와 인수 후 추가 투자가 동시에 발생할 수 있다.','ACV 인수 후 물량과 영업마진, 부지 투자 후 현금을 분리해 확인한다.','인수 순지출은 실적 FCF에서 제외 · 일부 재무표 대사 미완료'],
 chrw:['화주·운송사 연결망에서 처리량이 늘면 단위당 비용이 하락한다.','운임 비교가 쉬워지면 비용 절감액이 화주에게 넘어가고 차입 부담은 남을 수 있다.','직원당 물량과 영업마진이 함께 오르는지, 인수 이후 순차입이 얼마나 늘었는지 본다.','RXO 인수 및 12월 회사채 발행 전 독립 사업 기준']
}
export function localDay(d=new Date()){
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
export function reviewFlags(r,s,today=localDay()){
 const issues=[]
 if(s.due&&s.due<=today)issues.push('재검토 기한 도래')
 if(r.cases?.some(t=>!t))issues.push('복합 시나리오 산출 불가')
 if(s.base&&(s.base.sourceHash!==r.sourceHash||s.base.version!==r.version||
   JSON.stringify(s.base.cases)!==JSON.stringify(r.cases)))issues.push('기존 판단 근거 재확인')
 if(s.decision==='매수 검토'&&(!s.reason?.trim()||!s.counter?.trim()||!s.rule||!s.due))
  issues.push('매수 검토 기록 미완성')
 return issues
}
export function brief(c,r,s,margin,quoteDate,fmt,pct){
 const [thesis,against,check,quality]=briefs[c]
 const [bear,base,bull]=r.cases
 const priceTest=t=>t&&t.price>0&&t.price*(1-margin/100)>=r.quote
 const verdict=!bear||!bull?'일부 경로 산출 불가':priceTest(base)?
  (priceTest(bear)?'하방에서도 가격 조건 충족':'기본 충족 · 하방에서 미달'):
  (priceTest(bull)?'상방에서만 가격 조건 충족':'세 경로 모두 가격 조건 미달')
 const flags=reviewFlags(r,s)
 const names=['하방','기본','상방']
 const note=c==='nongshim'?'라면 물량·스낵 시장·기타 및 해외 성장률 ±1.5%p, 지역 마진 ±0.4%p. 하방에서 단기금융상품 전액 제외.':'매출 성장률 ±2%p, 영업마진 ±0.5%p.'
 return `<article id="brief">
 <div class="heading"><strong>투자 심의 요약</strong><button id="print" type="button">요약 인쇄</button></div>
 <small>실적 종료 ${r.actual.year}.${String(r.actual.month).padStart(2,'0')} · 기준 종가 ${quoteDate} ${fmt(r.quote)} · ${quality}</small>
 <div class="verdict"><b>${verdict}</b> · 요구 안전마진 ${margin}%<br>
 ${bear?'하방 가치와 기준가 차이 '+pct(bear.price/r.quote-1):'하방 평가 불가'} · 기본 영업가치 중 잔존가치 ${pct(r.terminal)}</div>
 <div class="arguments"><div><b>투자 가설</b><p>${thesis}</p></div><div><b>반대 논거</b><p>${against}</p></div></div>
 <p class="verify"><b>다음 확인</b>　${check}</p>
 <h3>여러 조건이 함께 바뀔 때</h3>
 <div class="paths">${r.cases.map((t,i)=>`<div><b>${names[i]}</b>${t?`<strong>${fmt(t.price)}</strong>
 <small>기준가 대비 ${pct(t.price/r.quote-1)}</small><small>검토 한도 ${t.price>0?fmt(t.price*(1-margin/100)):'—'}</small>
 <small>첫해 영업마진 ${pct(t.margin)} · WACC ${pct(t.w)}</small>`:'<p>산출 불가</p>'}</div>`).join('')}</div>
 <small>${note} 하방은 WACC +1%p, 상방은 −1%p. 추가 AI 효과 제외. 검토 한도는 주당가치 × (1 − 요구 안전마진). 경로별 차이는 예상 수익률이 아닙니다.</small>
 <div class="expect"><b>기준 종가를 설명하는 첫해 영업마진</b>
 ${r.impliedMargin?('기본 '+pct(base.margin)+' → 역산 '+pct(r.impliedMargin.margin)+' ('+((r.impliedMargin.margin-base.margin)*100).toFixed(2)+'%p 차이)'):r.marginLimit?'마진을 10%p 높여 '+pct(r.marginLimit.margin)+'로 적용해도 '+fmt(r.marginLimit.price)+'로 기준가 미달':'±10%p 내 검증된 해 없음'}
 <small>${c==='nongshim'?'추정 3년의 지역별 영업마진을 같은 폭으로 조정하고 안정기 목표는 유지합니다.':'추정기와 안정기의 영업마진을 함께 조정합니다.'} 성장률과 할인율은 고정한 조건부 계산입니다.</small></div>
 <h3>기본 주당가치의 구성</h3><div class="bridge">${[...r.bridge,r.price].map((n,i)=>`<div><small>${['1~3년 현재가치','4~7년 현재가치','잔존가치 현재가치','순금융 조정','주당가치'][i]}</small><b>${i&&i<4&&n>=0?'+':''}${fmt(n)}</b></div>`).join('')}</div>
 <small>순금융 조정은 인정 현금에서 차입금과 비지배지분을 뺀 금액입니다. 표시 단위에서 반올림합니다.</small>
 <details><summary>사용한 파일과 계산 규칙</summary>${r.sources.map(file=>`<a href="../${c}/${file}">${file}</a> `).join(' · ')} · <a href="snapshot.mjs">시나리오</a> · <a href="../engine/valuation.mjs">DCF</a></details>
 <div class="briefState">${flags.join(' · ')||'저장한 판단'} <span id="lastDecision"></span>　<a href="#record" id="jumpRecord">검토 기록 ↓</a></div>
 <p id="printRecord"></p></article>`
}
