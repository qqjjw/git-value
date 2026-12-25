# 수집된 표에서 HTML까지

수집 프로젝트가 저장한 기업별 연간 CSV 또는 JSON을 읽는다. 네트워크 조회나 AI 호출은 없다. 한 파일에 하나의 기업을 사용하며 연결·별도·제품·사업부는 scope 값으로 구분한다. 다른 형식은 표로 펼치는 어댑터만 추가한다.

~~~sh
node run.mjs report report/examples/IS2025.json
node run.mjs report report/examples/peer003230.json report/examples/signed.json
node run.mjs report /path/input.csv - private/company.html
~~~

결과는 기본적으로 private/report.html에 덮어쓴다. 원문과 설정, 실제 실행 코드가 포함된 단일 HTML이므로 비공개 파일로 관리한다. 공개 페이지의 파일 열기는 브라우저 메모리에서만 동작한다. 파일을 바꾸거나 새로고침하면 편집 내역이 사라진다. 규칙 저장으로 설정을 보관하고 다음 실행에 전달한다. 근거 JSON에는 원천 값도 들어간다.

## 입력

~~~csv
scope,source,locator,label,unit,2024,2025
연결,결산표,표1 행1,매출액,억원,500,610
연결,결산표,표1 행2,영업이익,억원,45,60
~~~

연도 열 대신 year,value도 가능하다. JSON은 행 객체 배열 또는 {"defaults":{...},"rows":[...]} 형식이다. 원문 URL 또는 파일 식별자를 source로, 표·행 위치를 locator로 둔다. locator 생략 시 입력 순번을 쓴다. 재정렬되는 표에는 고정 식별자를 권장한다. label, year, value, unit, scope, source, locator 필드명을 fields로 연결한다. 파일의 값이 테이블 기본값과 설정 기본값보다 우선한다.

~~~json
{
  "fields":{"label":"항목","unit":"단위","year":"회계연도","value":"값"},
  "defaults":{"scope":"국내","source":"제품별 실적"},
  "aliases":{"판매수량":"volume","실판매금액":"sales"},
  "metrics":{"volume":{"name":"판매량","unit":"개"}},
  "required":["sales","volume"]
}
~~~

metrics로 등록한 수치 지표는 자동으로 보고서에 표시된다. 금액은 원·KRW·천원·백만원·억원을 억원으로 환산하고 나머지는 선언한 단위와 정확히 일치해야 한다. invert는 지정한 표준 키 전체의 부호를 반전한다. 다른 부호 관행의 표를 섞지 않는다. 같은 이름의 수익·손실이 서로 다른 경제적 의미라면 개별 규칙을 사용한다. 개별 규칙은 범위|위치|원문명, 범위|원문명, 원문명 순으로 우선 적용된다. 수동 지정도 단위·중복 검사를 거친다.

기본 필수 키는 sales, ebit, profit이다. 유효한 입력과 매출이 양수인 경우 영업이익률을 계산한다. 비용은 양의 지출액 기준으로 대사한다. 차이가 1원 미만이면 일치로 표시한다. 반올림 공시는 별도로 확인한다. 자동 대사는 원천의 정확성과 회계적 의미를 보증하지 않는다. DCF와 미래 가정은 기존 농심 모델에 별도 유지한다.

## 예시와 재현

examples/convert.py는 이미 저장된 세 회사의 연결 손익 HTML에서 연도 및 위치를 보존해 JSON으로 옮긴 예시다. lxml이 필요하며 원문 경로 옆의 .url 파일을 사용한다. 일반 CSV·JSON 처리에는 Node만 필요하다. 주석 번호를 제거하기 전 원문명을 남긴다. 삼양식품과 오뚜기의 음수 비용에는 signed.json을 적용했다. 주당이익, 제목행, 기타포괄손익 등 미등록 행과 귀속 중복은 자동 반영하지 않는다.

공개 예시 생성은 node run.mjs report --examples, 일치 검사는 node run.mjs report --check, 회귀 검사는 node tests/mapping.mjs, 별도 Chromium 검사는 node tests/report.cjs로 실행한다.
