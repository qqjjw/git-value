import {standalone} from './standalone.mjs'
import {statementsCSV} from './statements.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {example} from './example.mjs'
import {runCases,runModel,scenario} from './model.mjs'

export function main([file,name]){
 if(!file)throw Error('node run.mjs model10 --demo 또는 node run.mjs model10 input.json [case]')
 const demo=file==='--demo'
 const bytes=demo?JSON.stringify(example(),null,2)+'\n':fs.readFileSync(file,'utf8')
 const d=JSON.parse(bytes)
 if(name&&!Object.hasOwn(d.cases,name))throw Error('미등록 조합 '+name)
 const result=name?runModel(scenario(d,d.cases[name])):runCases(d)
 const hash=createHash('sha256').update(bytes).digest('hex')
 const folder=path.resolve('private/model10',hash.slice(0,16))
 fs.mkdirSync(folder,{recursive:true})
 const output=path.join(folder,name?'case-'+encodeURIComponent(name)+'.json':'result.json')
 const csv=output.slice(0,-5)+'.csv'
 const html=output.slice(0,-5)+'.html'
 if(!demo&&[csv,output,html].includes(path.resolve(file)))throw Error('입력 파일과 출력 파일 경로가 같습니다.')
 if(demo)fs.writeFileSync(path.join(folder,'input.json'),bytes)
 fs.writeFileSync(output,JSON.stringify({inputSHA256:hash,case:name??null,...result},null,2)+'\n')
 fs.writeFileSync(csv,statementsCSV(result))
 console.log(result.status, d.baseYear+' 기준',result.rows.length+'년',result.valuation.price.toFixed(2),d.currency,
  '경고',result.warnings.length,'건')
 for(const w of result.warnings.slice(0,6))console.log(w.path,w.issue)
 for(const c of result.cases??[])console.log(c.name,c.status,c.price.toFixed(2))
 fs.writeFileSync(html,standalone(d,name,demo?'가상 복합기업':path.basename(file)))
 console.log(html)
 console.log(csv)
 console.log(output)
}
