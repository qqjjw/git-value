/* @intent 표의 헤더만 보고 열을 연결한다. 표준 열 이름을 우선하고 후보가 여러 개인 별칭은 사용자가 고른다.
붙여넣은 표에서 연도 앞 첫 칸이 비어 있으면 열 이름만 ‘항목’으로 붙인다. 원천값과 단위, 연결 범위는 추정하지 않는다. */
const yearColumn=/^(?:FY\d{4}|\d{4}년?)$/
const fieldLabels={
 label:['계정','계정명','계정과목','항목','항목명','지표','지표명','과목','account','accountname','item','metric','name'],
 year:['연도','년도','회계연도','사업연도','결산연도','기준연도','fiscalyear','fy'],
 value:['값','금액','수치','원본값','원천값','실적','amount','original','rawvalue'],
 scope:['범위','연결구분','연결여부','연결별도','연결별도구분','보고범위','구분','사업부','부문','segment','entity'],
 unit:['단위','금액단위','표시단위','원천단위','units','rawunit'],
 source:['출처','자료출처','원본','출처주소','출처url','원문url','url','sourceurl','파일명'],
 locator:['위치','원본위치','원문위치','행','행번호','표위치','row','location','rowid']
}
export function guessFields(table){
 const headers=new Set()
 for(const row of table.rows){
  if(!row||typeof row!=='object'||Array.isArray(row))throw Error('각 행에는 열 이름과 값이 필요합니다.')
  for(const k of Object.keys(row))headers.add(k)
 }
 const years=[],columns=[],fields={}
 for(const k of headers)(yearColumn.test(k)?years:columns).push(k)
 const normalize=k=>k.normalize('NFKC').toLowerCase().replace(/[\s_./·-]/g,'')
 for(const [key,aliases] of Object.entries(fieldLabels)){
  const candidates=columns.filter(k=>normalize(k)===key||aliases.includes(normalize(k)))
  if(headers.has(key))fields[key]=key
  else if(candidates.length===1)fields[key]=candidates[0]
 }
 return {fields,columns,years}
}

export function parsePaste(text,parseFn=parse,csvFn=csv){
 // 끝의 탭은 마지막 열의 결측을 보존하므로 trim()을 쓰지 않는다.
 const raw=text.replace(/^\uFEFF/,'').replace(/^[\r\n]+/,'')
 if(!raw.trim())throw Error('첫 행의 열 이름과 데이터를 함께 붙여넣으세요.')
 if(/^[\s]*[\[{]/.test(raw))return parseFn(raw)
 const header=raw.split(/[\r\n]/,1)[0]
 const delimiter=header.replace(/"(?:[^"]|"")*"/g,'').includes('\t')?'\t':','
 const cells=header.split(delimiter)
 const blankCorner=!cells[0].trim()&&cells.slice(1).some(c=>yearColumn.test(c.trim()))
 const source=blankCorner?'항목'+raw:raw
 if(delimiter===',')return parseFn(source)
 const rows=csvFn(source,delimiter)
 if(!rows.length)throw Error('열 이름 아래의 데이터 행도 선택해 주세요.')
 return {rows}
}
