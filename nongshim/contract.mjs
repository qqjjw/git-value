/* @intent 농심 연결 실적과 평가 기준일의 필수 입력을 고정한다. 비교 자료가 없으면 빈칸으로 남기고 추정에 대입하지 않는다. */
export const contract=new Map()
function add(start,unit,keys,optional=false,end=2025){
 for(const k of keys.split(' ')){
  const check=['shares','exchangeShares','population'].includes(k)?v=>Number.isSafeInteger(v)&&v>0:
   ['quote','sales','korea','pretax','exchangePrice','demand','003230Sales','007310Sales'].includes(k)?v=>v>0:
   ['deposit','cash','short','long','bond','lease1','lease2'].includes(k)?v=>v>=0:
   ['shinShare','shrimpShare'].includes(k)?v=>v>0&&v<=100:
   ['acc','grant','deduct','ppe','intang'].includes(k)?v=>v<=0:null
  for(let y=start;y<=end;y++)contract.set(y+'/'+k,{unit,check,optional})
 }
}
add(2016,'천원','gross acc grant net')
add(2021,'원','sales deduct cost sga ebit pretax tax profit parent nci cfo wc ppe intang ar ap stock assets liab eq rou')
add(2021,'천원','korea kop elim da lease')
add(2021,'천원','usa',true)
add(2021,'백만원','ramen snack other')
add(2021,'%','shrimpShare')
add(2021,'원/상자','shin shrimp',true)
add(2021,'%','shinShare wb gdp',true)
add(2021,'USD/t','wheat palm',true)
add(2021,'명','population',true)
add(2021,'백만 식','demand usDemand',true)
for(const peer of ['003230','007310']){
 const keys=peer+'Sales '+peer+'Op'
 add(2021,'백만원',keys,true,2022)
 add(2023,'원',keys,true)
}
add(2025,'원','cash deposit short long bond lease1 lease2 minority')
add(2025,'주','shares exchangeShares')
add(2025,'원/주','quote exchangePrice')
add(2025,'%','rf')
