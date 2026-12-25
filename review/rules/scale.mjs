/* @intent 이 출처의 축약 기호 T·B·m·K를 각각 조·십억·백만·천으로 해석한다.
재무 금액은 억원, 희석 EPS는 원/주, 주식수는 주로 구분하여 서로 다른 단위가 섞이지 않게 한다.
표시값의 소수점을 십진 이동할 뿐, 표시 전에 반올림된 원단위 금액을 복원하지 않는다. */
export default function scale(token,unit){
 if(!token)return {value:null,factor:null}
 const exponent=({'':0,K:3,m:6,B:9,T:12})[token.suffix]-(unit==='억원'?8:0)
 if(!Number.isInteger(exponent)||!['억원','원/주','주'].includes(unit))throw Error('단위 확인')
 return {value:Number(token.signed+'e'+exponent),factor:Number('1e'+exponent)}
}
