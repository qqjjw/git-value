# model10 · 전처리된 비금융기업 10년 모형

[10단계 계획표](PLAN.md) · [가상 입력 생성기](example.mjs) · [회귀 검사](../tests/model10.mjs)

[10년 통합 보고서](https://qqjjw.github.io/git-value/model10/)에서 가상 자료를 열거나 `model10/1` 입력 JSON을 선택한다. 제품과 연도를 고르고 표의 수치를 누르면 해당 시점의 입력과 계산값을 확인할 수 있다. 마지막 단계의 시나리오 표에서 기준 가정을 수정하면 조합별 결과도 갱신된다. 입력 저장은 기준 입력과 충격 정의를 보존하고 CSV는 선택한 조합의 결과를 저장한다. 변경 내용은 자동 저장되지 않는다.

CLI는 JSON, CSV와 함께 동일한 이름의 오프라인 HTML도 생성한다. 최신 Chrome에서 직접 열 수 있다. 입력 원문이 포함되므로 개인 파일은 공개하지 않는다. 브라우저 검사는 Playwright와 Chromium 환경에서 `node tests/model10.cjs`로 실행한다.

Node.js 20 이상, 외부 의존성 없음. 저장소 루트에서 다음 명령을 실행한다.

```sh
node run.mjs model10 --demo
node tests/model10.mjs
node run.mjs check
```

첫 명령은 private/model10/입력해시앞16자리/ 에 가상 input.json과 전체 result.json을 쓴다. 출력된 디렉터리의 input.json을 복사해 사용한다. 재실행하면 같은 입력의 산출물을 갱신한다. 실데이터는 private/ 안에 보관한다.

```sh
node run.mjs model10 private/my-input.json
node run.mjs model10 private/my-input.json mixed
```

두 번째 명령은 지정한 조합의 20년 전체를 case-mixed.json으로 저장한다. 함수 호출 시 model.mjs의 runModel(d), runCases(d), runModel(scenario(d, ['churn']))을 사용한다. 검증 전 내부 함수 roll은 예제 생성용이다.

## 입력 계약 model10/1

예제는 2016~2025년 실적, 2026~2035년 명시 추정이다. 기준연도는 바꿀 수 있다. 연도는 각각 10개로 고정하며 지역·사업부·제품·경쟁사 개수는 입력에서 읽는다. 영문자로 시작하는 영숫자와 밑줄 ID를 사용한다. 첫 연도부터 같은 범위로 재작성한 자료를 넣는다.

|위치|정의|
|---|---|
|schema, currency, baseYear|model10/1, 표시 통화 3자리, 실적 마지막 연도|
|products|제품·지역 조합별 ID → segment, region, method. 같은 제품을 여러 지역에서 팔면 지역별 별도 ID로 둔다. 각 ID는 독립 시장이며 겹치는 시장은 사전 분할한다.|
|opening|첫해 직전 cash, debt, equity와 segments별 순설비 ppe, 순영업운전자본 nwc. 현금 + 순설비 + NWC = 금융부채 + 자본|
|history, forecast|각 행 year, basis(출처 묶음 또는 가정 근거), regions, products, segments, transfers, finance. history에만 실제 reported.is / bs / cf 요구|
|projects|product, spend(현금 지출 연도), start(가동 연도), cost, capacity(증가분). 지출 후 가동하는 추정기간 내 프로젝트만 지원|
|valuation|평가일 금리·자본 구조·주당가치 환산·안정기 가정|
|shocks, cases|입력 경로별 변화 묶음과 명시적으로 실행할 조합. 미사용 시 빈 객체|

### 단위

비율은 소수, 지출·비용은 양수다. 예제는 백만 USD, 백만 주, 백만 판매단위, 단위당 현지통화다. 단가 × 수량 × fx가 표시금액 단위에 맞도록 사전 정규화한다. 지역별 fx는 현지통화 1당 표시통화다. 제품 price, unitCost, fixed, marketPrice와 경쟁사 금액은 현지통화 기준이다. 사업부·본사·연결·프로젝트 금액은 표시통화 기준이다. unitScale은 금액 배율 ÷ 주식 수 배율이다. 예를 들어 억원과 백만 주는 100, 백만 USD와 백만 주는 1이다. quote는 주당 가격이다.

### 산업·제품·경쟁

- regions는 population, householdSize, income(가처분소득), spending(소비성향), gdpGrowth, inflation, materialGrowth, fx를 연도별로 제공한다. 시장 수량 = 가구 수 × penetration × frequency × (1 − substitution). marketPrice가 시장 평균 단가다.
- products별 capacity는 증설 프로젝트를 제외한 기존 공급 한도다. share는 시장 기준 비교 수량 점유율이다. 금융 부문이나 서로 중복되는 고객군은 별도 사전 정의가 필요하다. peers의 price, share, capacity, margin, capital, capex로 경쟁사의 공급·가격·수익성을 산출한다. 플랫폼 경쟁사는 take도 넣는다. 경쟁사 ROIC는 동일 세율 적용 근사치다.
- 실적은 실제 units, price, unitCost를 사용한다. 추정 가격은 전년 가격에 자체 priceGrowth와 물가·경쟁사 가중평균 가격 변동을 더한 성장률을 적용한다. peerWeight가 경쟁 가격 비중이다. 단위원가는 원재료와 물가의 가중 상승률을 적용한 뒤 생산성 배율로 나눈다. materialWeight와 productivity로 지정한다.
- 대체 매출 기준은 시장 수량 × share × marketPrice × fx이며 플랫폼은 수수료율도 적용한다. 괴리율 20% 초과 시 경고한다. 두 추정이 같은 입력을 쓰는 경우 독립 검증으로 볼 수 없다.

|method|수량 및 매출 규칙|
|---|---|
|units|전년 수량에 demandGrowth, 실질 소비 증가율 × incomeBeta, GDP 성장률 × gdpBeta, 차입금리 변화 × −rateBeta 합산 적용|
|market|시장 수량 × share × 판가|
|capacity|가동 가능 생산능력 × utilization × 판가|
|subscription|전년 고객 × (1 − churn) + newUsers에 연 ARPU 적용. 기말 인원 기준 근사|
|platform|시장 수량 × share × 거래 단가 × take. GMV를 별도로 더하지 않음|
|stores|stores × traffic × 객단가|

판매량은 생산능력과 경쟁사 점유 후 남은 시장을 초과하지 못한다. 실제 초과는 오류, 예측 초과는 미충족 수량을 별도 기록한다. 고정비 fixed 차감 전후 공헌이익과 제품 손익분기 수량을 구분한다. 제품별 변동비와 고정비에 내부 매입, 상각, 사업부 overhead를 중복 포함하지 않는다.

### 재무제표와 검증

- segments는 overhead, maintenance, expansion을 입력한다. 실적에는 ar, inventory, ap, da를, 추정에는 dso, dio, dpo와 depreciationRate를 사용한다. 매출채권은 외부매출 기준, 재고·매입채무는 외부 변동비 기준 365일 방식이다. 증설비는 expansion에 중복 반영하지 않는다. 가동 전 건설중자산은 상각하지 않는다.
- transfers는 from, to, amount의 배열이다. transferPolicy는 settled-consumed만 허용한다. 내부 매출과 내부 매입을 동액 제거한다. 미실현 내부 재고 이익과 내부 채권이 남는 기업은 이 계약으로 바로 처리할 수 없다.
- finance에 hq, borrowing, principal, interestRate, tax, dividend, buyback을 지정한다. 이자는 기초·기말 평균 금융부채 기준, 세금은 양의 세전이익에만 적용한다. 주주환원은 현금·자본을 줄이고 DCF는 평가일 주식 수를 사용한다. 자금 부족을 임의 차입으로 채우지 않는다.
- history.reported는 원본에서 표준화한 필드별 금액이다. 예제 input.json의 세 표와 동일한 키를 사용한다. 연결 손익, 재무상태, 현금흐름의 모든 필드를 계산값과 대사한다. 허용오차는 표시 금액 기준 0.000001 + 상대오차 1e-10이다. 기타 금융손익, 환산차이, 별도 리스 및 무형자산, 세액공제, 증자와 인수합병 등은 자동 추정하지 않는다. 해당 기업은 계약을 확장한 뒤 사용한다. 차이를 0으로 채우지 않는다.
- 가상 실적은 예제 생성기가 동일 계산식으로 만들었다. 실제 회계 정책의 타당성을 증명하지 않는다. 테스트에 고정 수치와 독립적인 재무 항등식, 부호·시점·결측·변조 검사, 수기 DCF 대사를 별도 포함했다.

### 평가와 감사 경로

- valuation의 rf, beta, erp, kd, debt_weight, tax로 평가일 WACC를 구한다. 연도별 finance.interestRate와 구분한다. 10년 명시 FCFF 이후 fade년 동안 margin, growth, roic로 수렴한다. incremental은 전환기 출발 증분 ROIC다. fade=0이면 10년 직후 안정기로 전환한다.
- 기준일 현금에서 reserve를 제외하고 금융부채 및 minority를 차감한다. shares와 unitScale로 주당가치를 계산한다. probability와 severity는 AI 손실 시험용으로 잔존가치의 현재가치에 곱해 최종 주주가치에서만 차감한다. reverse는 10년 균일 FCFF 성장 이후 즉시 영구 성장하는 별도 진단이다. sensitivity는 WACC 행과 영구성장률 열에 −1, −0.5, 0, +0.5, +1%p를 적용한 주당가치다. 해가 없으면 null이다.
- shocks는 예를 들어 {"path":"products.product_3.utilization","add":0.08,"from":3,"to":10} 형식의 배열이다. 기간은 첫 추정연도부터 1~10이다. 숫자 필드에 가산하며 중복 수정은 거부한다. 실제 계산에 쓰이는 경로를 선택한다. 조합은 명시된 경우만 계산한다.
- 확인 순서는 status, warnings, cases, drivers → valuation.flows → rows의 is/bs/cf, segments, products, regions → 동일 연도·ID의 입력과 basis 순이다. 입력 SHA256은 사용한 JSON 바이트를 식별한다. 경고나 오류가 없더라도 자동 승인하지 않는다.
- 오류는 실행을 중단한다. hold는 자금 부족 또는 주당가치 비양수, review는 가정 검토 필요, calculated는 등록된 경고 없음이다. 예제의 전환기 순자본 회수와 첫 전환기 FCFF 변화 경고는 의도적으로 노출한다.

## 결과를 빠르게 확인하는 방법

CLI는 JSON과 같은 경로에 20개 연도를 열로 배치한 CSV도 만든다. A는 실적, E는 추정이다. 금액 단위는 입력의 표시 배율을 그대로 유지한다. 예제 금액은 백만 USD이다. 비율 0.1은 10%이고 분모가 유효하지 않으면 공란이다. 파일에는 세 재무제표와 FCFF, ROIC, 경제적 이익이 담긴다.

독립 대사는 node tests/model10-reference.mjs 로 실행한다. 이 사례는 예제 생성기에서 실적을 가져오지 않는다. 매년 매출 100, 영업이익 25, 법인세율 20%, 순재투자 0인 기업의 세 재무제표를 별도 작성했다. WACC 10%, 영구성장 0%이면 영업가치 200, 현금 20, 차입금 40, 주식 10 기준 주당가치는 18이다. 회수 지연, 이자율 변경, 실적 오류도 검사한다.

## 가치평가 논점

첫 화면은 NYU Stern의 [가치평가 도구](https://pages.stern.nyu.edu/~adamodar/New_Home_Page/valuationtools.html)와 [안정성장률 설명](https://pages.stern.nyu.edu/~adamodar/New_Home_Page/valquestions/stablegrowthrate.htm)을 참고해 구성했다. 안정기 자본을 검증하는 아래 경로는 이 프로젝트에서 선택한 시나리오다.

- 기존 엔진은 전환기 NOPAT 증감을 증분 수익률로 나눠 재투자를 추정한다. 이익이 감소하면 자본 회수가 발생하므로 전환기 말 자본을 별도로 확인한다.
- 대안에서는 안정기 ROIC가 전체 자본에 적용된다고 가정한다. 전환기 말 필요 자본은 안정기 첫해 NOPAT ÷ ROIC다. 매출 대비 투하자본 비율을 10년 차에서 목표까지 선형 보간한다. 매년 자본 증가액을 NOPAT에서 뺀다. 전환 기간이 없거나 10년 차 자본이 양수가 아니면 대안을 생략한다.
- 역산은 매출 경로와 나머지 가정을 고정하고 대안의 주당가치가 입력 기준가에 도달하는 안정기 영업이익률을 구한다. 전환기 마진과 자본이 선형으로 변하므로 50%와 100%에서 구한 기울기를 이용하고 다시 평가해 오차를 검사한다. 기존 DCF의 단순 FCFF 성장률 역산과 구분한다.
- 이 검토는 화면과 오프라인 HTML에 적용한다. 기존 엔진의 JSON, CSV와 기존 DCF 표은 그대로 유지한다. AI 차감은 기존 DCF에서 별도로 확인한다.

## 한 페이지에서 읽는 순서

시장과 경쟁 → 제품과 사업부 → 연결 이익과 현금흐름 → 주당가치 → 판단과 검증 순으로 읽는다. 첫 제품은 외부 매출 증감액이 가장 큰 사업부에서 증감액이 가장 큰 제품이다. 제품 선택은 검토 대상을 바꾸며 연결 실적을 필터링하지 않는다. 근거 표는 처음 펼칠 때 생성하고, 입력 변경 시 펼친 표만 현재 결과로 갱신한다. 연도 선택은 20년 추이의 강조 연도를 바꾼다. 본문의 장기 전망은 추정 마지막 해 기준이다.
