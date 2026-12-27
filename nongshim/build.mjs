/* @intent 원천 단위와 모델 단위를 한 행에 보관한다. 데이터와 계산 코드의 버전을 분리해 변경 원인을 구분한다. */
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {prepare,analyze} from './model.mjs'
import {units} from '../core/audit.mjs'
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8')
const hash=s=>createHash('sha256').update(s).digest('hex')
const src=JSON.parse(read('source.json')),a=prepare(src.entries,src.sources??null)
const model=analyze(a)
if(!model.v)throw Error('DCF 산출 실패')
const rules=['../core/audit.mjs','contract.mjs','model.mjs','depth.mjs','mix.mjs','build.mjs'].map(file=>{
 const intent=read(file).match(/^\/\* @intent ([\s\S]+?)\*\//)?.[1].trim()
 if(!intent)throw Error(file+' @intent 누락')
 return {file,intent}
})
const files=['../core/audit.mjs','contract.mjs','model.mjs','depth.mjs','mix.mjs','../engine/valuation.mjs']
const version=hash(read('source.json')),engine=hash(files.map(read).join('\n'))
const summary={price:model.v.price,quote:model.x.quote,mos:model.v.mos,accounts:new Set(src.entries.map(r=>r[1])).size}
const entries=src.entries.map(([y,k,id,label,v,u])=>[y,k,id,label,v,u,a[y-2016][k],units[u]?.[1]??u,src.sources[id]])
const csv='\uFEFF'+[['year','key','source','account','original','unit','mapped','target_unit','url'],...entries].map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')
for(const [file,body] of Object.entries({'mapped.csv':csv,'meta.json':JSON.stringify({rules,version,engine,files,summary})})){
 if(process.argv.includes('--check')){
  if(body!==read(file))throw Error(file+' 재생성 필요')
 }else fs.writeFileSync(new URL(file,import.meta.url),body)
}
console.log(entries.length,model.v.price)

import {snapshot} from '../contents/snapshot.mjs'
snapshot('nongshim',model.rows.slice(0,5).map(r=>[r.year,(r.cfo-r.capex)*100]),{},model,[
 ['단기금융상품 인정률 0% / 100%',analyze(a,{depositRate:0}).v,model.v],
 ['지역 영업마진 ±0.5%p',analyze(a,{opShift:-.005}).v,analyze(a,{opShift:.005}).v],
 ['설비투자율 ±1%p',analyze(a,{capexRate:model.x.capexRate+.01}).v,analyze(a,{capexRate:model.x.capexRate-.01}).v]
],analyze(a,{depositRate:0}).cases[0],shift=>analyze(a,{opShift:shift}).v)
