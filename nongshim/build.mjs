/* @intent 원천 단위와 모델 단위를 한 행에 보관한다. 원본 자료 버전이 달라지면 이전 검토 메모를 자동 승계하지 않는다. */
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {prepare,analyze} from './model.mjs'
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8')
const save=(f,s)=>fs.writeFileSync(new URL(f,import.meta.url),s)
const src=JSON.parse(read('source.json')),a=prepare(src.entries)
const model=analyze(a)
const rules=['model.mjs','build.mjs'].map(file=>({file,intent:read(file).match(/^\/\* @intent ([\s\S]+?)\*\//)[1].trim()}))
const version=createHash('sha256').update(read('source.json')+read('model.mjs')+read('../engine/valuation.mjs')).digest('hex')
const entries=src.entries.map(([y,k,id,label,v,u])=>[y,k,id,label,v,u,a[y-2016][k],({'원':'억원','천원':'억원','백만원':'억원','주':'백만 주','%':'비율'})[u]||u,src.sources[id]])
save('mapped.csv','\uFEFF'+[['year','key','source','account','original','unit','mapped','target_unit','url'],...entries].map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))
save('meta.json',JSON.stringify({rules,version}))
console.log(entries.length,model.v.price)
