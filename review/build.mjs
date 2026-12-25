/* @intent 공개 가능한 원천 표에 고정 규칙을 실행하고 검토 화면과 CSV를 동일한 결과에서 만든다.
의도 설명은 실행 파일 맨 위의 @intent 주석만 허용한다. 누락되면 설명을 생성하지 않고 실패한다. */
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8')
const write=(p,d)=>fs.writeFileSync(new URL('004370/'+p,import.meta.url),d)
const hash=s=>createHash('sha256').update(s).digest('hex')
const files=['import.mjs','rules/identify.mjs','rules/parse.mjs','rules/scale.mjs','rules/check.mjs','build.mjs']
const rules=files.map(file=>{
 const code=read(file),intent=code.match(/^\/\* @intent ([\s\S]*?)\*\//)?.[1].trim()
 assert(intent,'의도 주석 누락 '+file)
 return {file,intent,hash:hash(code),code}
})
const [identify,parse,scale,check]=await Promise.all(files.slice(1,-1).map(async p=>(await import('./'+p)).default))
const sources=JSON.parse(read('004370/source/statements.json')),dict=JSON.parse(read('accounts.json'))
const records=[],seen=new Set(),csv=[['statement','row','account','label','key','year','display','missing','signed','suffix','factor','value','unit','url','html_sha256']]
assert.equal(sources.length,3)
for(const s of sources){
 assert.equal(s.currency,'KRW')
 assert.deepEqual(s.years,Array.from({length:10},(_,i)=>'FY'+(2016+i)))
 assert.deepEqual(s.dates,s.years.map(y=>y.slice(2)+'-12-31'))
 assert.deepEqual(s.rows.map(r=>r.label).sort(),Object.keys(dict[s.id]).sort())
 for(const [i,row] of s.rows.entries()){
  const item=identify(s.id,row.label,dict)
  assert(!seen.has(item.key));seen.add(item.key)
  assert.equal(row.cells.length,10)
  const values=row.cells.map((c,j)=>{
   const token=parse(c),converted=scale(token,item.unit),year=s.years[j]
   csv.push([s.id,i+1,row.label,item.name,item.key,year,c.display,c.missing,token?.signed,token?.suffix,converted.factor,converted.value,item.unit,s.url,s.sha256])
   return {year,...c,...token,...converted}
  })
  records.push({...item,id:s.id,row:i+1,label:row.label,values})
 }
}
const checks=check(records),origin=sources.map(({rows,...s})=>s)
const revision=hash(JSON.stringify({records,origin,rules,checks}))
write('report.json',JSON.stringify({records,origin,rules,checks,revision}))
write('mapped.csv','\uFEFF'+csv.map(r=>r.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n')
console.log(records.length,csv.length-1,checks.filter(c=>c.state==='검토').map(c=>[c.year,c.name,c.gap]))
