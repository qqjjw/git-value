/* @intent 재무제표 종류와 원문 계정명을 함께 대조하여 같은 이름의 다른 항목을 분리한다.
현금흐름표의 순이익과 손익계산서의 순이익처럼 중복될 수 있는 수치는 별도 보관하고 합산하지 않는다.
이름이 바뀌거나 사전에 없는 항목은 추정 매핑하지 않고 빌드를 중단한다. */
export default function identify(statement,label,dictionary){
 const item=dictionary[statement]?.[label]
 if(!item?.key||!item.name)throw Error('미등록 계정 '+statement+' / '+label)
 return item
}
