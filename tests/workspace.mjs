import assert from 'node:assert/strict'
import fs from 'node:fs'
import {prepare,analyze} from '../nongshim/model.mjs'
import {validate,scope,snapshot,changes} from '../core/audit.mjs'
import {contract} from '../nongshim/contract.mjs'
import {trace} from '../nongshim/trace.mjs'
import {statuses,readBook} from '../nongshim/notebook.mjs'
const src=JSON.parse(fs.readFileSync('nongshim/source.json'))
const data=snapshot(src)
for(const [k,index,v] of [['deposit',4,null],['rf',4,'3.3'],['shares',5,'백만원'],['deposit',5,'백만원'],['quote',4,0],['shares',4,1.2],['stock',0,2026],['stock',2,'broken'],['sales',4,Infinity]]){
 const s=structuredClone(src)
 s.entries.find(e=>e[1]===k)[index]=v
 assert.throws(()=>prepare(s.entries,s.sources),new RegExp(k))
}
assert.throws(()=>prepare([...src.entries,src.entries[0]]),/중복/)
assert.throws(()=>prepare(src.entries.filter(r=>r[1]!=='deposit')),/deposit/)
const noGDP=src.entries.filter(r=>r[1]!=='gdp')
assert.equal(validate(noGDP,contract,src.sources).length,5)
assert.equal(analyze(prepare(noGDP)).v.price,analyze(prepare(src.entries)).v.price)
const book={company:'004370',schema:1,note:'연구',settings:{},memos:{},history:[],decisions:Object.fromEntries(['deposit','sales'].map(k=>[k,{scope:scope(data,k),status:'승인'}]))}
assert.deepEqual(readBook(JSON.stringify(book),['deposit','sales'],{}),book)
assert.throws(()=>readBook(JSON.stringify({...book,company:'x'}),[],{}))
const next=structuredClone(data)
next['2025/deposit'][0]++
assert.deepEqual(statuses(book,next),{deposit:'재검토',sales:'승인'})
assert.equal(changes(data,next).length,1)
next['2025/sales'][4]+='a'
assert.equal(statuses(book,next).sales,'재검토')
assert.equal(changes(data,next).find(d=>d.key==='2025/sales').kind,'근거·단위 변경')
const code=fs.readFileSync('nongshim/page.mjs','utf8')
for(const [,text] of code.matchAll(/annual\(r,\{([^}]+)\}/g)){
 for(const [,k] of text.matchAll(/(\w+):'/g))for(const row of analyze(prepare(src.entries)).rows){
  if(!Number.isFinite(row[k]))continue
  for(const fact of trace(row.year,k).facts)assert.ok(data[fact],row.year+' '+k+' → '+fact)
 }
}
const dcf=trace(2025,'dcf')
for(const key of ['2025/deposit','2025/shares','2025/rf','2023/da','2025/ramen'])assert.ok(dcf.facts.includes(key))
assert.ok(!dcf.facts.includes('2025/quote'))
assert.ok(trace(2025,'mos').facts.includes('2025/quote'))
console.log('Input contract, review scope, backup and source paths passed')
