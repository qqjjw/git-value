/* @intent 저장한 HTML과 명세서의 일치 여부를 확인한 뒤 공개 표의 행명·표시값만 옮긴다.
   세션 정보와 페이지 스크립트를 공개하지 않으며 원본 파일의 해시로 사후 대조를 지원한다. */
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {join} from 'node:path'
const ott=process.argv[3]==='007310',ticker=ott?'007310':'004370'
const folder=process.argv[2]
const read=f=>fs.readFileSync(join(folder,f))
const manifest=JSON.parse(read('manifest.json'))
assert.equal(manifest.symbol,'KRX:'+ticker)
const result=[]
for(const id of ['income-statement','balance-sheet','cash-flow-statement']){
 const file=id+'.html',bytes=read(file),s=manifest.statements.find(x=>x.id===id)
 assert.equal(createHash('sha256').update(bytes).digest('hex'),s.sha256)
 const table=bytes.toString().match(/<table class="statements-table__table">([\s\S]*?)<\/table>/)[1]
 const clean=x=>x.replace(/<!--[\s\S]*?-->/g,'').replace(/<[^>]*>/g,'').trim().replaceAll('&amp;','&').replaceAll('&nbsp;',' ')
 const rows=Array.from(table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g),m=>m[1]).filter(r=>r.includes('statements-table__row-label')).map(r=>({
 label:clean(r.match(/<span class="statements-table__row-label">([\s\S]*?)<\/span>/)[1]),
 cells:Array.from(r.matchAll(/<td class="statements-table__value([^>]*)>([\s\S]*?)<\/td>/g),m=>({display:clean(m[2]),missing:m[1].includes('is-missing'),note:m[1].match(/title="([^"]*)"/)?.[1]||''}))
 }))
 const original=JSON.parse(read(id+'.json'))
 assert.deepEqual(rows,original.rows)
 assert.deepEqual([...table.matchAll(/class="statements-table__period-name">(FY\d+)</g)].map(m=>m[1]),original.years)
 assert.deepEqual([...table.matchAll(/<time datetime="([^"]+)"/g)].map(m=>m[1]),original.dates)
 assert.equal(original.currency,'KRW')
 assert(bytes.toString().includes('class="statements-table__scale-currency">KRW<'))
 assert.equal(s.url,'https://www.alphaspread.com/security/krx/'+ticker+'/financials/'+id)
 result.push({id,url:s.url,sha256:s.sha256,currency:original.currency,years:original.years,dates:original.dates,rows})
}
fs.writeFileSync(new URL(ott?'../ottogi/source/statements.json':'004370/source/statements.json',import.meta.url),JSON.stringify(result,null,2)+'\n')
