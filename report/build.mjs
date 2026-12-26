/* @intent 동일한 변환 코드와 원본을 독립 HTML에 담아 로컬에서도 재검토할 수 있게 한다. 개인 입력은 공개 예시 목록에 자동 등록하지 않는다. */
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {parse,transform,csv} from './transform.mjs'
import {automate} from './auto.mjs'
import {parsePaste} from './input.mjs'
const here=fileURLToPath(new URL('.',import.meta.url))
const read=f=>fs.readFileSync(path.resolve(here,f),'utf8')
const literal=v=>JSON.stringify(v).replaceAll('<','\\u003c')
export function html(bundles,publicPage=false){
 const files=['transform.mjs','input.mjs','auto.mjs'].map(f=>read(f).replace(/^import .*$/gm,''))
 const intent=files.map(src=>{
  const note=src.match(/^\/\* @intent ([\s\S]+?)\*\//)?.[1].trim()
  if(!note)throw Error('@intent 누락')
  return note
 }).join('\n')
 const code=files.join('\n')
 const parts={STYLE:read('style.css'),DATA:literal(bundles),CODE:literal(code),INTENT:literal(intent),ENGINE:code,VIEW:['view.mjs','review.mjs','setup.mjs'].map(read).join('\n')}
 const nav=publicPage?'<script id="site-nav" type="application/json">"../contents.js"</script>':''
 return read('template.html').replace('<!--NAV-->',nav).replace(/\/\*(STYLE|DATA|CODE|INTENT|ENGINE|VIEW)\*\//g,(_,key)=>parts[key])
}
export function build(args){
 const [file,rules,out]=args
 const sample=!file||file==='--check'||file==='--examples'
 const bundles=sample?[['농심 · 004370','IS2025'],['삼양식품 · 003230','peer003230'],['오뚜기 · 007310','peer007310']].map(([name,f])=>({name,text:read('examples/'+f+'.json')})):
 [{name:path.basename(file),text:fs.readFileSync(file,'utf8'),config:rules&&rules!=='-'?JSON.parse(fs.readFileSync(rules,'utf8')):{}}]
 for(const b of bundles){
  const data=parsePaste(b.text,parse,csv)
  b.config=automate(data,b.name,b.config)
  const {records,sections}=transform(data,b.config)
  const excluded=records.filter(r=>!r.reason&&r.issues.length)
  const errors=sections.flatMap(s=>s.checks).filter(c=>c.state==='불일치')
  console.log(b.name,'| 반영',records.filter(r=>r.value!=null).length+'/'+records.length,'| 직접 제외',records.filter(r=>r.reason).length,'| 검토',excluded.length,'| 필수 누락',sections.flatMap(s=>s.missing).length,'| 대사 불일치',errors.length)
  if(!sample)console.log('검토 항목', [...new Set(excluded.map(r=>r.label+'('+r.issues.join(',')+')'))].slice(0,10).join(' · '))
 }
 const document=html(bundles,sample)
 if(file==='--check'){
  if(document!==read('index.html'))throw Error('node run.mjs report --examples 실행 필요')
  return
 }
 const dest=sample?path.join(here,'index.html'):path.resolve(out??'private/report.html')
 if(!sample&&(!dest.endsWith('.html')||[file,rules].some(p=>p&&path.resolve(p)===dest)))throw Error('별도 .html 경로 필요')
 fs.mkdirSync(path.dirname(dest),{recursive:true})
 fs.writeFileSync(dest,document)
 console.log(dest)
}
