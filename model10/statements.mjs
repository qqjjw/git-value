// 결과의 숫자를 재계산하거나 반올림하지 않고 기간을 열로 전개한다.
export const groups=[
 ['is','손익계산서','sales 매출 variable 변동비 fixed 제품고정비 overhead 사업부공통비 hq 본사비 ebitda EBITDA da 상각비 ebit 영업이익 interest 이자비용 pretax 세전이익 taxes 법인세 netIncome 순이익'],
 ['bs','재무상태표','cash 현금 ar 매출채권 inventory 재고 ppe 순설비 assets 자산 ap 매입채무 debt 차입금 liabilities 부채 equity 자본'],
 ['cf','현금흐름표','openingCash 기초현금 netIncome 순이익 da 상각비 delta 운전자본증가 cfo 영업현금 capex 설비투자 cfi 투자현금 borrowing 차입 principal 상환 dividend 배당 buyback 자사주매입 cff 재무현금 closingCash 기말현금'],
 [null,'가치평가','capital 투하자본 nopat 세후영업이익 inv 순재투자 fcff FCFF margin 영업이익률 roic ROIC inc 증분ROIC reinvestment 재투자율 economicProfit 경제적이익']
]
export function statementsCSV(result){
 const {rows,currency}=result
 const lines=[['구분','계정','키','단위',...rows.map(r=>r.year+(r.actual?'A':'E'))]]
 for(const [group,label,spec] of groups){
  const items=spec.split(' ')
  for(let i=0;i<items.length;i+=2){
   const k=items[i],unit=['margin','roic','inc','reinvestment'].includes(k)?'비율(소수)':currency
   const values=rows.map(r=>(group?r[group]:r)[k])
   if(!values.every(v=>v===null||Number.isFinite(v)))throw Error('CSV 수치 오류 '+k)
   lines.push([label,items[i+1],group?group+'.'+k:k,unit,...values])
  }
 }
 return '\uFEFF'+lines.map(line=>line.join(',')).join('\r\n')+'\r\n'
}
