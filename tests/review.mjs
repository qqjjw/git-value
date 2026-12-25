import assert from 'node:assert/strict'
import fs from 'node:fs'
import parse from '../review/rules/parse.mjs'
import scale from '../review/rules/scale.mjs'
import identify from '../review/rules/identify.mjs'
const doc=JSON.parse(fs.readFileSync('review/004370/report.json'))
for(const r of doc.rules){
 const src=fs.readFileSync('review/'+r.file,'utf8')
 assert.equal(src,r.code)
 assert.equal(src.match(/^\/\* @intent ([\s\S]*?)\*\//)[1].trim(),r.intent)
}
assert.equal(doc.records.length,77)
assert.equal(doc.records.flatMap(r=>r.values).filter(v=>v.value===null).length,25)
assert.equal(doc.checks.length,70)
assert.equal(doc.checks.filter(c=>c.state==='검토').length,13)
const at=k=>doc.records.find(r=>r.key===k).values.at(-1).value
assert.equal(at('cf.capex'),-679)
assert.equal(at('cf.financing_other'),1.871)
assert.equal(at('bs.shares'),5800000)
assert.equal(at('is.eps_diluted'),27970.25)
assert.equal(at('is.nonrecurring'),0)
assert.equal(at('is.revenue'),35000)
assert.throws(()=>parse({display:'1X'}))
assert.throws(()=>identify('bs','New',{}))
assert.equal(scale(null,'억원').value,null)
console.log('Review checks passed')
