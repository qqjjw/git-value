/* @intent 다른 표나 다른 행에서 같은 의미를 나타내는 수치를 교차 검증한다.
표시값의 반올림 가능성을 감안하여 항등식 차이를 기록하고 원자료와 변환값은 수정하지 않는다.
축약값마다 마지막 표시 자리의 절반을 오차로 가정한 합계를 사용한다. 정밀도에 대한 가정이며 원문 오류를 단정하지 않는다.
오차 가정을 넘으면 우선 검토하고 미공시는 제외한다. */
export default function check(records){
 const rules=[
 ['자산과 부채·자본 합계',['bs.assets','bs.liabilities_equity']],
 ['자산과 부채 및 자본',['bs.assets','bs.liabilities','bs.equity']],
 ['순이익 표 간 대사',['is.net_income','cf.net_income']],
 ['영업이익',['is.operating_income','is.gross_profit','is.operating_expenses']],
 ['잉여현금흐름',['cf.free_cash_flow','cf.cfo','cf.capex']],
 ['현금 증감',['cf.cash_change','cf.cfo','cf.cfi','cf.cff','cf.fx']],
 ['유형자산 순액',['bs.ppe_net','bs.ppe_gross','bs.accumulated_depreciation']]
 ]
 return rules.flatMap(([name,keys])=>records[0].values.map(({year},i)=>{
  const cells=keys.map(k=>records.find(r=>r.key===k).values[i])
  const values=cells.map(c=>c.value)
  const gap=values.includes(null)?null:Number(values.reduce((a,b)=>a-b).toFixed(8))
  const tolerance=cells.reduce((sum,c)=>sum+(c.suffix?c.factor*0.5*10**(-c.decimals):0),0)
  return {name,keys,year,values,gap,tolerance,state:gap===null?'제외':Math.abs(gap)>tolerance?'검토':gap===0?'일치':'반올림 가능'}
 }))
}
