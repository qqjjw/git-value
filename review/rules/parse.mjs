/* @intent 공시되지 않은 값과 실제 0을 구분한다. 미공시 표시는 null로 남긴다.
괄호는 음수로 읽고 원문이 양수인 비용은 임의로 뒤집지 않는다. 숫자 사이의 천 단위 공백만 제거한다.
지원하지 않는 표기와 누락 상태 불일치는 즉시 중단한다. */
export default function parse({display,missing,note}){
 if(missing){
  if(display!=='—'||note!=='Not reported')throw Error('미공시 표시 확인')
  return null
 }
 const neg=display.startsWith('(')&&display.endsWith(')')
 const match=(neg?display.slice(1,-1):display).match(/^((?:\d{1,3}(?:\s\d{3})+|\d+)(?:\.\d+)?)([TBmK]?)$/)
 if(!match)throw Error('미지원 표기 '+display)
 const number=match[1].replace(/\s/g,'')
 return {signed:(neg?'-':'')+number,suffix:match[2],decimals:number.split('.')[1]?.length||0}
}
