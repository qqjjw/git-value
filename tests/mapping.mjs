import assert from 'node:assert/strict'
import fs from 'node:fs'
import {parse,transform} from '../report/transform.mjs'
import {html} from '../report/build.mjs'
const read=f=>JSON.parse(fs.readFileSync('report/examples/'+f+'.json'))
const ref=JSON.parse(fs.readFileSync('nongshim/source.json')).entries
for(const [file,code] of [['IS2025',''],['peer003230','003230'],['peer007310','007310']]){
 const data=read(file),rules=code?read('signed'):{}
 const {records,sections:[s]}=transform(data,rules)
 assert.equal(s.missing.length,0)
 assert.equal(s.checks.filter(c=>c.state==='불일치').length,0)
 assert.equal(s.checks.filter(c=>c.state==='일치').length,code?9:12)
 if(code){
  assert.equal(transform(data).sections[0].checks.filter(c=>c.state==='불일치').length,9)
  assert.equal(records.filter(r=>r.issues.includes('중복 후보')).length,12)
  assert.equal(s.cells.has('2025/parent'),false)
 }
 for(const y of s.years)for(const [k,orig] of [['sales','Sales'],['ebit','Op']]){
  assert.equal(s.cells.get(y+'/'+k).value,ref.find(r=>r[0]===+y&&r[1]===(code?code+orig:k))[4]*1e-8)
 }
}
const src='계정,연도,수치\r\n"매출 (주22,33)",2024,"1,000"\r\n영업이익,2024,(100)\r\n영업이익,2025,-'
const cfg={fields:{year:'연도',label:'계정',value:'수치'},defaults:{scope:'연결',source:'공시',unit:'백만원'}}
const {sections:[s],records:r}=transform(parse(src),cfg)
assert.equal(s.cells.get('2024/!margin').value,-10)
assert.equal(r[2].value,null)
assert.ok(r[2].issues.includes('결측'))
assert.throws(()=>parse('a,a\n1,2'))
assert.throws(()=>parse('a,b\n1'))
assert.throws(()=>transform(parse(src),{...cfg,aliases:{x:'unknown'}}))
const row={scope:'국내',year:2025,unit:'개',source:'판매표',label:'수량',value:0}
const settings={required:['qty'],aliases:{수량:'qty'},metrics:{qty:{name:'판매량',unit:'개'}}}
const item=a=>transform({rows:[{...row,...a}]},settings).records[0]
assert.equal(item({}).value,0)
for(const value of ['1,2','-',null,'',Infinity,9007199254740992])assert.equal(item({value}).value,null)
for(const k of ['scope','source','year','unit','label'])assert.equal(item({[k]:null}).value,null)
assert.equal(transform({rows:[row,{...row,scope:'해외'}]},settings).sections.length,2)
assert.ok(!html([{name:'</script><img>',text:src}]).includes('</script><img>'))
console.log('Mapping checks passed · 3 companies, 18 reference values')
