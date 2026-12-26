# C.H. Robinson · 2026-12-24

SEC [Company Facts](https://data.sec.gov/api/xbrl/companyfacts/CIK0001043277.json)에서 필요한 연간 및 9개월 누적 데이터만 보관한다. 동일 기간의 비교 공시가 여러 개면 기준일 이내 가장 최근 신고본을 사용한다. 기준일 이후 비교 자료는 제외한다.

1. 원본을 갱신할 때에만 저장소 루트에서 python3 chrw/extract.py /path/to/companyfacts.json 을 실행한다. 원본 공시의 접수번호, 보고서 기간, 제출일과 태그가 입력에 남는다.
2. node run.mjs auto chrw/input private/chrw 로 공통 엔진의 자동 감사 결과를 확인한다. 금액은 USD에서 백만 USD로 변환한다. 비율이나 원화와 합산하지 않는다.
3. node chrw/build.mjs 로 정적 투자 보고서와 원장을 생성한다. node chrw/build.mjs --check 로 재생성 일치를 검사한다.
4. market.json에는 별도 공시·설명회·시세 자료를 기록했다. 원문의 사업 해석과 투자 가정은 template.html과 build.mjs의 수동 분석이다. 발행주식 수는 SEC Company Facts의 dei.EntityCommonStockSharesOutstanding에서 10-Q 접수번호가 일치하는 표지 수치를 사용한다. 신규 공시 적용 시 본문과 가정도 재검토한다.

대사 35건 중 14건은 세전손익 및 대차 검증이다. 나머지 21건은 매출원가·판관비·귀속 순이익 등 필요한 입력을 모두 구성하지 않아 미검증으로 남는다. EPS 연간값과 누적값은 가중평균 주식 수 차이에 따라 단순 합산 오차가 있을 수 있다.
