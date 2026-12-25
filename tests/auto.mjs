import {batch} from '../report/batch.mjs'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
const root=fs.mkdtempSync(path.join(os.tmpdir(),'value-record-'))
const input=path.join(root,'in'),out=path.join(root,'out')
fs.mkdirSync(input)
const run=()=>batch(input,out)
const write=(k,v)=>fs.writeFileSync(path.join(input,k),v)
try{
 for(const peer of ['003230','007310'])write(peer+'.json',fs.readFileSync('report/examples/peer'+peer+'.json'))
 write('004370.source.json',fs.readFileSync('nongshim/source.json'))
 write('broken.json','{')
 write('partial.csv','항목,2025\n매출액,12')
 const first=run()
 assert.equal(first.rebuilt,4)
 assert.equal(first.results.find(r=>r.error).name,'broken.json')
 assert.equal(first.results.find(r=>r.name==='partial.csv').applied,0)
 assert.equal(first.results.find(r=>r.name==='004370.source.json').dcf,'460,600원')
 for(const r of first.results.filter(r=>/^00\d+\.json$/.test(r.name))){
  const audit=JSON.parse(fs.readFileSync(path.join(out,r.audit)))
  assert.equal(r.failed,0)
  assert.equal(audit.checks.filter(c=>c.state==='일치').length,15)
  assert.deepEqual(audit.config.invert,['cost','sga','tax'])
 }
 assert.equal(run().rebuilt,0)
 write('partial.csv.rules.json',JSON.stringify({defaults:{unit:'억원',scope:'연결'}}))
 const next=run()
 assert.equal(next.rebuilt,1)
 assert.equal(next.results.find(r=>r.name==='partial.csv').applied,1)
 const bad=JSON.parse(fs.readFileSync('report/examples/peer003230.json'))
 bad.rows.find(r=>r.label==='매출원가')['2025']='100'
 bad.rows.find(r=>r.label==='지배기업의 소유주지분')['2025']='20'
 write('003230.json',JSON.stringify(bad))
 const result=run().results.find(r=>r.name==='003230.json')
 assert.ok(result.failed>0)
 const audit=JSON.parse(fs.readFileSync(path.join(out,result.audit)))
 assert.ok(!audit.config.invert.includes('cost'))
 assert.equal(audit.records.find(r=>r.key==='parent').value,null)
 write('003230.json','{}')
 const stale=run().results.find(r=>r.name==='003230.json')
 assert.ok(stale.error&&!stale.report)
 assert.ok(!fs.readFileSync(path.join(out,'index.html'),'utf8').includes(result.report))
 console.log('Unattended batch, cache, ambiguity and stale-result checks passed')
}finally{fs.rmSync(root,{recursive:true,force:true})}
