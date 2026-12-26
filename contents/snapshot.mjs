/* @intent 기업별 빌드가 사용한 동일 입력에서 비교용 기본값을 생성한다. 실적 FCF와 추정 FCFF를 구분하고
금액은 백만 현지 통화로 맞춘다. 할인율 충격은 영업 추정과 AI 가정을 바꾸지 않는다. */
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {project} from '../engine/projection.mjs'
import {value,version} from '../engine/valuation.mjs'

export function snapshot(code,history,input,custom){
 const normalized={...input}
 if(!custom)for(const k of ['rate','tax','incremental','w','growth','roic']){
  assert(Number.isFinite(input[k]),code+' '+k)
  normalized[k]/=100
 }
 const model=custom??project(normalized)
 const {rows,x,v,reverse}=model
 assert(v,code+' '+model.error)
 const tax=custom?model.tax:normalized.tax
 const stress=value(rows,x,tax,v.w+.01)
 assert.equal(history.length,5)
 history.forEach(([year,fcf],i)=>{
  assert(Number.isInteger(year)&&Number.isFinite(fcf)&&year===history[0][0]+i)
 })
 const sources={nongshim:['source.json'],ottogi:['source/statements.json','../report/examples/peer007310.json'],chrw:['input/CHRW.json','input/CHRW.json.rules.json','market.json'],cprt:['input/CPRT.json','input/CPRT.json.rules.json']}[code]
 const hash=createHash('sha256')
 for(const file of sources)hash.update(fs.readFileSync(new URL('../'+code+'/'+file,import.meta.url)))
 const data={code,sourceHash:hash.digest('hex'),version,history,quote:x.quote,price:v.price,stress:stress?.price??null,
  reverse,w:v.w,g:v.g,tax,terminal:v.terminal/v.ev,forecast:v.flows.slice(0,3).map(r=>[r.year,r.sales*x.unitScale,r.fcff*x.unitScale]),inputs:custom?x:input}
 const body=JSON.stringify(data,null,2)+'\n'
 const file=new URL(code+'.json',import.meta.url)
 if(process.argv.includes('--check'))assert.equal(fs.readFileSync(file,'utf8'),body,code+' 비교표 재생성 필요')
 else fs.writeFileSync(file,body)
}
