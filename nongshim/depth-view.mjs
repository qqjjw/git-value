import {study} from './depth.mjs'
export function depthView(years,current,{link,table,section,block,pct,f,num}){
 const d=study(years,current),{x,w,rows}=current
 const last=rows[4],prev=rows[3],remote=d.annual.regions[1],t=d.transition
 const delta=n=>Number.isFinite(n)?(n>0?'+':'')+f(n):'—'
 const ref=(r,k)=>link(r.year,k,f(r[k]))
 const metric=(name,value,desc)=>'<div><small>'+name+'</small><strong>'+value+'</strong><small>'+desc+'</small></div>'
 const grid=(name,view)=>block(name,table(['금융상품 인정률',...d.rates.map((n,i)=>(2025-i)+'년 '+pct(n))],
  d.scenarios.map(s=>[pct(s.deposit),...s.values.map(test=>{
   if(!test)return '산출 불가'
   const price=test[view],pass=price*(1-x.hurdle)>=x.quote
   return '<span class="'+(pass?'pass':'')+'">'+num(price)+(pass?' ✓':'')+'</span>'
  })])))
 const goal=obj=>!obj?'범위 밖':pct(obj.rate)+(obj.recovery?' *':'')
 const product=(label,b)=>[label,...b.products.map(delta),delta(b.sales)]
 const period=(label,b)=>[...b.regions.map((r,i)=>[label+(i?' 해외':' 한국'),delta(r.sales),pct(r.before),pct(r.after),delta(r.size),delta(r.margin),delta(r.profit)]),
  ['조정·제거','—','—','—','—','—',delta(b.elimination)],['연결 합계',delta(b.sales),'—','—','—','—',delta(b.profit)]]
 const sum=d.cfo-d.cashInvestment
 return section('depth','농심 심층 분석　/　해외 성장은 이익으로 남았나','FY2025 · 억원, 주당 원',`
 <div class="takeaway"><b>2025년 이익 회복을 이끈 곳은 한국이다.</b> 해외 매출은 늘었지만 영업이익은 줄었다. 한국 부문 이익 증가가 해외 감소와 연결 조정의 영향을 상쇄했다. 해외 매출 성장만으로 가치를 높게 평가하기 어렵다.</div>
 <div class="signals">
 ${metric('해외 외부매출 증감',delta(remote.sales),'2024 → 2025')}
 ${metric('해외 부문 영업이익 증감',delta(remote.profit),'분석용 마진 '+pct(remote.before)+' → '+pct(remote.after))}
 ${metric('추정 증분 수익률',pct(d.ratio),'2025 → 2028 · WACC '+pct(w))}
 </div>
 ${block('1　라면 총매출에서 연결 매출까지',table(['기간','라면','스낵','기타','매출에누리 등','순매출 증감'],[
 product('2021 → 2025',d.cycle),product('2024 → 2025',d.annual),product('2025 → 2028E',d.forecast)])+
 '<p>2025년 라면 총매출은 '+delta(d.annual.products[0])+'억원 변했다. 전사 매출에누리 등의 차감률은 '+pct(-prev.deduct/(prev.sales-prev.deduct))+'에서 '+pct(-last.deduct/(last.sales-last.deduct))+'로 높아졌다. 제품별 에누리 배분은 확인되지 않는다. 신라면 상자 가격은 전체 제품의 실현 단가가 아니다.</p>')}
 ${block('2　영업이익 변동을 매출과 마진으로 분해',table(['구분','매출 증감','종전 마진','이후 마진','매출 효과','마진 효과','영업이익 증감'],[...period('24→25',d.annual),...period('25→28E',d.forecast)])+
 '<p>매출 효과 = 매출 증감 × 종전 마진. 마진 효과 = 이후 매출 × 마진 변화. 해외 손익은 연결에서 한국과 조정·제거를 뺀 잔액이다. 부문 손익을 외부매출로 나눈 분석용 비율이므로 물량·환율·원가의 개별 인과는 확정할 수 없다. 추정에서는 해외 매출을 먼저 정하고 한국은 잔액으로 계산한다.</p>')}
 ${block('같은 이익 변화를 비용 측면에서 확인',table(['2024 → 2025','매출 증가 효과','원가율 효과','판관비율 효과','영업이익 증감'],[['연결',...d.costBridge.map(delta),delta(d.annual.profit)]])+
 '<p>매출원가율 '+pct(prev.cost/prev.sales)+' → '+pct(last.cost/last.sales)+', 판관비율 '+pct(prev.sga/prev.sales)+' → '+pct(last.sga/last.sales)+'. 전년 마진으로 매출 효과를 구하고 당년 매출에 비용률 하락 폭을 곱했다. 지역별 표와 합산하지 않는다.</p>')}
 <details><summary>연도별 원천값 확인 · 숫자를 누르면 계산 경로와 공시가 열립니다</summary>
 ${table(['연도','라면','에누리 등','해외 매출','한국 이익','해외 이익','조정·제거','원가','판관비','영업현금','투자'],d.history.map(r=>[r.year,...['ramen','deduct','foreign','kop','fop','elim','cost','sga','cfo','capex'].map(k=>ref(r,k))]))}</details>
 ${block('3　성장에 쓴 자본은 비용을 벌었나?',table(['연도','기초 투자자본','세후영업이익','ROIC','WACC 차감 후','경제적 이익'],d.calendar.map((q,i)=>[q.year+(q.year>2025?'E':''),f(rows[i].capital),f(rows[i+1].nopat),pct(q.roic),f(q.spread*100,2)+'%p',f(q.economic)]))+
 '<p>2021~25년 누적 영업현금 '+num(d.cfo)+'억원에서 유·무형 취득 '+num(d.cashInvestment)+'억원을 빼면 '+num(sum)+'억원이다. 연결 순이익 합계 대비 '+pct(sum/d.profit)+'다. 이 현금지표와 리스·세금을 조정한 FCFF는 다르다.</p>'+
 '<p>2025~28년 투자자본 증감 '+delta(d.invested)+'억원, 세후영업이익 증감 '+delta(d.added)+'억원. 두 증감의 비율은 '+pct(d.ratio)+'다. '+(d.ratio==null?'순투자가 양수가 아니어서 비교를 생략한다.':d.ratio<w?'현재 자본비용에 못 미친다.':'현재 자본비용 이상이다.')+' 투자 회수 시차에 민감하며 프로젝트 IRR은 아니다.</p>'+
 '<small>경제적 이익 = 세후영업이익 − 기초 투자자본 × 현재 WACC. 과거에도 같은 WACC를 적용한 비교다. 실적 투자자본은 순유형자산 + 사용권자산 + 매출채권 + 재고 − 매입채무의 근사치다.</small>')}
 ${block('4　추정에서 전환기로 넘어갈 때',t?'<p>2028 → '+t.year+'년 FCFF 증감 <b>'+delta(t.delta)+'억원</b> = 세후영업이익 변화 '+delta(t.earnings)+'억원 + 순투자 감소 효과 '+delta(t.release)+'억원. 2028년까지는 지출·상각·운전자본을 추정하고, 이후에는 이익 증가액을 증분 ROIC로 나눈다. 산식 전환 효과를 영업 실적 개선으로 해석하면 안 된다.</p>':'<p>전환기 0년 설정으로 바로 안정기에 진입한다.</p>')}
 <div class="takeaway"><b>5　해외 수익성 회복과 현금의 가치를 따로 본다.</b> 가로축은 과거 해외 마진을 추정 3년에 적용한 결과다. 세로축은 단기금융상품 ${ref(last,'deposit')}억원 중 주주가치에 포함하는 비율이다. ✓는 기준가 ${num(x.quote)}원에서 안전마진 ${pct(x.hurdle)} 충족을 뜻한다.</div>
 ${grid('공통 DCF 주당가치','price')}
 ${grid('전환기의 음수 순투자에서 발생한 현금 유입을 제외한 주당가치','adjusted')}
 <p>두 번째 표는 음수 순투자의 현재가치만 차감한 보수적 시험이다. 다른 영업 가정과 잔존가치는 그대로 둔다. 투자자본을 매각하거나 회수할 수 있다는 증거가 충분한지 확인한다.</p>
 ${block('기준가와 요구 안전마진을 설명하는 해외 마진',table(['금융상품 인정률','기준가 충족','안전마진 충족','회수 제외 시 가치¹'],d.scenarios.map(s=>[pct(s.deposit),goal(s.required),goal(s.safe),s.safe?num(s.safe.adjusted)+'원':'—'])))}
 <small>* 전환기에 음수 순투자가 발생한다. ¹ 안전마진 충족에 필요한 마진을 그대로 두고 회수 효과만 제거했다. 해외 마진 0~20%에서 재평가한 결과가 목표가와 0.01원 이내로 일치할 때만 표시한다. 안정기 마진은 고정한다.</small>
 <p class="takeaway"><b>목표 주당가치 ${num(x.quote/(1-x.hurdle))}원</b>　${d.scenarios[2].safe?'금융상품 전액 인정 시 필요한 해외 마진은 '+pct(d.scenarios[2].safe.rate)+'다. '+(d.scenarios[2].safe.rate>Math.max(...d.rates)?'최근 3개년 중 가장 높은 비율을 넘어선다.':''):'금융상품 전액 인정 시에도 시험 범위에서 해를 확인하지 못했다.'} 이 표는 매출과 투자 가정을 유지한 조건부 시험이다.</p>
 <p><b>다음 공시에서 확인할 세 가지</b>　해외 부문 이익이 매출과 함께 회복되는가? 전사 에누리율이 낮아지는가? 증설 이후 순투자가 줄어도 이익이 유지되는가?</p>
 <p><a href="#parameters">가정 변경</a> · <a href="depth.mjs">분해 및 역산 코드</a> · <a href="../contents/#nongshim">심의 기록</a></p>`)
}
