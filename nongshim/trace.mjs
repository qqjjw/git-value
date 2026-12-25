// 보고서에서 입력 근거로 이동하는 경로. 연산은 model.mjs에만 둔다.
const common={
 growth:['전년 대비 매출 증가율','sales -sales'],
 ebitda:['영업이익 + 상각비','ebit da'],
 margin:['영업이익 ÷ 매출','ebit sales'],
 nopat:['영업이익 × (1 − 세율)','ebit rate'],
 inv:['현금 투자 + 사용권 취득·변경 − 상각비 + 운전자본 투입','capex lease da delta'],
 fcff:['세후영업이익 − 순재투자','nopat inv'],
 owner:['지배순이익 + 상각비 − 유지투자 − 사용권 취득·변경 − 양의 운전자본 투입','ni da maintenance lease delta'],
 maintenance:['현금 투자 × 유지투자 비중','capex @keep'],
 roic:['세후영업이익 ÷ 전년 말 추정 투자자본','nopat -capital'],
 reinvest:['순재투자 ÷ 세후영업이익','inv nopat'],
 inc:['세후영업이익 증가액 ÷ 전년 양의 순재투자','nopat -nopat -inv'],
 sam:['삼양식품 영업이익 ÷ 매출','003230Op 003230Sales'],
 ott:['오뚜기 영업이익 ÷ 매출','007310Op 007310Sales'],
 people:['인구 ÷ 10,000','population'],
 wacc:['주식비용과 세후 차입비용의 가중평균','rf @beta @erp @kd @debt_weight *rate'],
 equity:['기업가치 + 현금 + 인정 금융상품 − 금융부채 − 비지배지분','cash deposit @depositRate short long bond lease1 lease2 minority shares wacc']
}
const actual={
 foreign:['연결 매출 − 한국 외부매출','sales korea'],
 fop:['연결 영업이익 − 한국 영업이익 − 조정제거','ebit kop elim'],
 ni:['지배기업 귀속 순이익','parent'],
 capex:['유·무형자산 취득 지출의 부호 반전','ppe intang'],
 delta:['현금흐름표 운전자본 조정의 부호 반전','wc'],
 rate:['법인세비용 ÷ 세전이익','tax pretax'],
 capital:['유형자산 순액 + 사용권자산 + 매출채권 + 재고 − 매입채무','net rou ar stock ap']
}
const forecast={
 sales:['제품별 총매출 합계 + 에누리 등','ramen snack other deduct'],
 ramen:['전년 매출 × 단가·물량 성장 배율. 실제 판매량 미확보','-ramen @price @volume'],
 shrimpShare:['전년 국내 점유율 + 가정 증감 폭','-shrimpShare @shareDelta'],
 snack:['전년 매출 × 시장 성장 배율 × 국내 점유율 배율. 연결 매출의 대용치','-snack @snackMarket shrimpShare -shrimpShare'],
 other:['전년 기타 매출 × 성장 배율','-other @otherGrowth'],
 deduct:['제품 총매출 × 2025년 에누리율','ramen snack other =deduct =sales'],
 foreign:['전년 해외 매출 × 성장 배율','-foreign @foreignGrowth'],
 korea:['연결 매출 − 해외 매출','sales foreign'],
 kop:['한국 매출 × 조정한 2025년 한국 마진','korea =kop =korea @opShift'],
 fop:['해외 매출 × 조정한 2025년 해외 마진','foreign =fop =foreign @opShift'],
 elim:['매출 × 2025년 조정률','sales =elim =sales'],
 ebit:['한국 + 해외 영업이익 + 조정제거','kop fop elim'],
 da:['매출 × 최근 3년 평균 상각비율','sales *da *sales'],
 lease:['매출 × 최근 3년 평균 사용권 취득비율','sales *lease *sales'],
 delta:['매출 증감 × 최근 3년 평균 순운전자본 비율','sales -sales *ar *stock *ap *sales'],
 rate:['최근 3년 실효세율 평균','*rate'],
 capex:['매출 × 현금 투자율','sales @capexRate'],
 ni:['세후영업이익 + 2025년 지배순이익과 세후영업이익의 차액','nopat =parent =nopat'],
 capital:['기초 투자자본 + 순재투자','-capital inv']
}
export function trace(year,key){
 const facts=new Set(),assumptions=new Set(),steps=new Set(),visited=new Set()
 function visit(y,k){
  const id=y+'/'+k
  if(visited.has(id))return
  visited.add(id)
  const rule=common[k]??(y>2025?forecast:actual)[k]
  if(!rule){facts.add(id);return}
  steps.add(k+' · '+rule[0])
  for(const term of rule[1].split(' ')){
   const sub=term.slice(1)
   if(term.startsWith('@'))assumptions.add(sub)
   else if(term.startsWith('*'))for(let i=2023;i<=2025;i++)visit(i,sub)
   else if(term.startsWith('-'))visit(y-1,sub)
   else if(term.startsWith('='))visit(2025,sub)
   else visit(y,term)
  }
 }
 if(['dcf','mos'].includes(key)){
  steps.add('주당가치 = 주주가치 ÷ 유통주식 수 (단위 환산). 기업가치는 명시 기간과 잔존가치의 현재가치 합계')
  if(key==='mos'){steps.add('안전마진 = 1 − 기준가 ÷ 주당가치');visit(2025,'quote')}
  visit(2025,'equity')
  for(let y=2026;y<=2028;y++)visit(y,'fcff')
  for(const k of ['growth','margin','roic','fade','incremental'])assumptions.add(k)
 }else visit(year,key)
 return {facts:[...facts],assumptions:[...assumptions],steps:[...steps]}
}
