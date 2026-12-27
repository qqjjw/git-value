import {mix} from './mix.mjs'
const levels=['부진','기준','개선']
const names={kg:'한국 매출',fg:'해외 매출',km:'한국 마진',fm:'해외 마진'}
export function mixView(model,{num,pct,f,table}){
 const root=document.getElementById('mix')
 const {x}=model
 root.innerHTML=`<h2>한국과 해외의 실적이 엇갈리면?<small>지역별 혼합 시나리오 · 원/주</small></h2>
 <p>한국과 해외를 따로 움직여 연결 영업이익과 주당가치를 다시 계산한다. 각 칸을 선택하면 3개년 추정 근거가 열린다.</p>
 <form id="mixInputs">${Object.entries(names).map(([k,label],i)=>`<label>${label} ± <input type="number" min="0" max="10" step="any" required name="${k}" value="${[1,3,1,2][i]}"> %p</label>`).join('')}<button type="reset">초기화</button></form>
 <small>매출은 2026~28년 각 연도 성장률에 가감하고 마진은 ⅓, ⅔, 전액 순서로 적용한다. 부진은 두 항목 차감, 개선은 가산한다. 이 표만 변경되며 본문 재계산 시 초기화된다. 폭은 분석용 가정이며 다른 가정은 <a href="#parameters">적용한 DCF 설정</a>을 따른다.</small>
 <div id="mixGrid"></div><div id="mixPath" aria-live="polite"></div>
 <details><summary>모형 경계와 참고 영상</summary>
 <p>제품 기준 전망에서 지역별 성장률을 가져온 뒤, 충격 후에는 지역별 외부매출의 합으로 연결 매출을 대체한다. 부문 이익에 조정·제거를 한 번만 더한다. 해외는 한국 외 전체이며 미국 단독 자료가 아니다. 마진은 부문 영업이익을 외부매출로 나눈 분석용 비율이다. 음수 순투자 회수 제외 값은 전환기 자본 회수분의 현재가치만 뺀다.</p>
 <p>홍성현의 가치평가 · 인텔 파이낸셜 모델링　<a href="https://youtu.be/Mrw2lBdWLv0?t=97">01:37 내부거래</a> · <a href="https://youtu.be/Mrw2lBdWLv0?t=743">12:23 공시 기준</a> · <a href="https://youtu.be/Mrw2lBdWLv0?t=980">16:20 안전마진</a> · <a href="https://youtu.be/Mrw2lBdWLv0?t=1112">18:32 사업별 조합</a>. 분석 접근을 참고했다. 농심의 구분, 수치와 적용 방식은 자체 설계다. <a href="mix.mjs">계산 코드</a></p></details>`
 const form=root.querySelector('form'),box=root.querySelector('#mixGrid'),detail=root.querySelector('#mixPath')
 let selected=4
 function update(){
  detail.innerHTML=''
  if(!form.checkValidity()){box.textContent='각 충격 폭을 0~10%p로 입력하세요.';return}
  const settings=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,+v/100]))
  const grid=mix(model,settings)
  const pass=t=>t&&t.price>0&&t.price*(1-x.hurdle)>=x.quote
  const cell=i=>grid[i]?`<button data-case="${i}" aria-pressed="${i===selected}" aria-label="한국 ${levels[Math.floor(i/3)]} 해외 ${levels[i%3]} ${num(grid[i].price)}원">${num(grid[i].price)}${pass(grid[i])?' ✓':''}</button>`:'산출 불가'
  box.innerHTML=table(['한국 ↓ / 해외 →',...levels],levels.map((name,i)=>[name,...levels.map((_,j)=>cell(i*3+j))]))+
   `<p>기준가 ${num(x.quote)}원 · 요구 안전마진 ${pct(x.hurdle)} 충족 ${grid.filter(pass).length} / ${grid.filter(Boolean).length}개 (✓). 조합 수는 확률을 뜻하지 않는다.</p>`
  const t=grid[selected]
  if(!t){detail.textContent='이 조합의 매출과 이익 조건을 확인하세요.';return}
  detail.innerHTML=`<p><b>한국 ${levels[t.k+1]} × 해외 ${levels[t.f+1]}　${num(t.price)}원</b>　기본 대비 ${num(t.price-model.v.price)}원 · 회수 제외 ${num(t.adjusted)}원</p>`+
   table(['억원','한국 매출','한국 마진','한국 이익','해외 매출','해외 마진','해외 이익','조정','연결 영업이익','순투자','FCFF'],t.path.map(r=>[r.year,f(r.korea),pct(r.kop/r.korea),f(r.kop),f(r.foreign),pct(r.fop/r.foreign),f(r.fop),f(r.elim),f(r.ebit),f(r.inv),f(r.fcff)]))
 }
 box.onclick=e=>{if(e.target.dataset.case!=null){selected=+e.target.dataset.case;update();box.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})}}
 form.oninput=update
 form.onsubmit=e=>e.preventDefault()
 form.onreset=()=>{selected=4;setTimeout(update,0)}
 update()
}
