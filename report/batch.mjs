/* @intent 외부 프로젝트가 남긴 파일을 독립 처리한다. 입력·규칙·코드가 같으면 다시 계산하지 않고 실패한 파일에 이전 성공 결과를 연결하지 않는다. */
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {html} from './build.mjs'
import {parse,transform,csv} from './transform.mjs'
import {parsePaste} from './input.mjs'
import {automate} from './auto.mjs'
import {analyze,prepare,defaults} from '../nongshim/model.mjs'
import {units} from '../core/audit.mjs'

const hash=s=>createHash('sha256').update(s).digest('hex')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const read=file=>fs.readFileSync(file,'utf8')
const version=hash(html([])+['batch.mjs','../nongshim/model.mjs','../nongshim/contract.mjs','../core/audit.mjs','../engine/valuation.mjs'].map(f=>read(new URL(f,import.meta.url))).join('\n'))
function write(file,body){
 const temp=file+'.'+process.pid+'.tmp'
 fs.writeFileSync(temp,body,{flag:'wx'})
 fs.renameSync(temp,file)
}
function processTable(name,text,rules){
 const data=parsePaste(text,parse,csv)
 const config=automate(data,name,rules)
 const {records,sections}=transform(data,config)
 const checks=sections.flatMap(s=>s.checks.map(c=>({...c,scope:s.scope})))
 const missing=sections.flatMap(s=>s.missing.map(key=>s.scope+'/'+key))
 const issues=records.filter(r=>!r.reason&&r.issues.length)
 const failed=checks.filter(c=>c.state==='불일치').length
 const summary={state:failed||missing.length?'검증 보류':issues.length?'부분 반영':'처리 완료',applied:records.filter(r=>r.value!=null).length,
  pending:issues.length,missing:missing.length,failed,untested:checks.filter(c=>c.state==='미검증').length,
  dcf:'미산출 · 기업별 모델 입력 없음'}
 return {summary,audit:{config,records,checks,missing},page:html([{name,text,config}])}
}
function nongshim(text){
 const src=JSON.parse(text)
 const years=prepare(src.entries,src.sources??null)
 const {v,rows,w,notes,holds}=analyze(years)
 if(!v||holds.length)throw Error('농심 DCF 보류 '+holds.join(', '))
 const price=Math.round(v.price)
 const records=src.entries.map(([y,k,id,label,raw,unit])=>({y,k,label,raw,unit,source:src.sources[id],value:years[y-2016][k],target:units[unit]?.[1]??unit}))
 const format=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:2})
 const page=frame('농심 · 2025년 말 사후 평가',`<h2>기본 DCF ${format(price)}원 · WACC ${format(w*100)}%</h2>
 <p>기존 농심 전용 규칙 및 기본 가정 적용 · 금액 단위 억원 · E는 추정</p><p>${notes.join(' · ')} · 단기금융상품 전액 인정</p>
 <table><tr><th>연도</th><th>매출</th><th>영업이익</th><th>FCFF</th></tr>${rows.map(r=>'<tr><td>'+r.year+(r.year>2025?'E':'')+'</td><td>'+format(r.sales)+'</td><td>'+format(r.ebit)+'</td><td>'+format(r.fcff)+'</td></tr>').join('')}</table>
 <details><summary>가정과 할인 계산</summary><pre>${esc(JSON.stringify({defaults,v},null,2))}</pre></details><h2>입력 근거</h2>
 <table>${records.map(r=>'<tr><td>'+r.y+'</td><td>'+esc(r.label)+'</td><td>'+esc(r.k)+'</td><td>'+r.raw+' '+esc(r.unit)+'</td><td>'+r.value+' '+esc(r.target)+'</td><td>'+esc(r.source)+'</td></tr>').join('')}</table>`)
 return {summary:{state:'전용 모델 계산',applied:records.length,dcf:format(price)+'원'},page,audit:{records,defaults,v,rows,w,notes}}
}
function frame(title,body){
 return '<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+title+'</title><style>body{max-width:1100px;margin:30px auto;padding:12px;font:15px/1.7 sans-serif;color:#113733}table{border-collapse:collapse;width:100%}td,th{padding:9px;border-bottom:1px solid #ceddd9;overflow-wrap:anywhere}th{background:#edf5f1;text-align:left}a{color:#005445}</style><h1>'+title+'</h1>'+body+'</html>'
}
export function batch(folder='private/inbox',out='private/results'){
 if(path.resolve(folder)===path.resolve(out))throw Error('입력과 출력 폴더를 분리하세요.')
 if(folder==='private/inbox')fs.mkdirSync(folder,{recursive:true})
 const files=fs.readdirSync(folder,{withFileTypes:true}).filter(e=>e.isFile()&&/\.(csv|tsv|json)$/i.test(e.name)&&!e.name.startsWith('.')&&!/\.rules\.json$/i.test(e.name)).map(e=>e.name).sort()
 fs.mkdirSync(out,{recursive:true})
 const manifest=path.join(out,'status.json')
 let prior=[]
 if(fs.existsSync(manifest))prior=JSON.parse(read(manifest)).results
 else if(fs.readdirSync(out).length)throw Error('자동 보고서 전용 빈 출력 폴더가 필요합니다.')
 const results=[]
 let rebuilt=0
 for(const name of files){
  try{
   const file=path.join(folder,name),sidecar=file+'.rules.json'
   const text=read(file),rule=fs.existsSync(sidecar)?read(sidecar):'{}'
   const id=hash(JSON.stringify([version,name,text,rule]))
   const old=prior.find(r=>r.id===id)
   const report=id+'.html',audit=id+'.json'
   if(old&&[report,audit].every(f=>fs.existsSync(path.join(out,f)))){results.push(old);continue}
   if(text.includes('\uFFFD'))throw Error('UTF-8 인코딩 확인')
   const model=name==='004370.source.json'
   if(model&&rule!=='{}')throw Error('전용 모델은 별도 매핑 규칙 미지원')
   const result=model?nongshim(text):processTable(name,text,JSON.parse(rule))
   write(path.join(out,report),result.page)
   write(path.join(out,audit),JSON.stringify({name,id,version,...result.audit},null,2))
   results.push({name,id,report,audit,...result.summary})
   rebuilt++
  }catch(e){results.push({name,state:'실패',error:e.message})}
 }
 const body=JSON.stringify({version,results},null,2)
 if(!fs.existsSync(manifest)||read(manifest)!==body||!fs.existsSync(path.join(out,'index.html'))||rebuilt){
  const rows=results.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+esc(r.state)+'</td>'+(r.error?'<td colspan="4">'+esc(r.error)+'</td>':'<td>'+r.applied+'</td><td>'+(r.pending==null?'전용 입력 검증':[r.pending,r.missing,r.failed,r.untested].join(' / '))+'</td><td>'+esc(r.dcf)+'</td><td><a href="'+r.report+'">보고서</a> · <a href="'+r.audit+'">근거</a></td>')+'</tr>').join('')
  write(path.join(out,'index.html'),frame('자동 처리 결과','<p>자동 계산 결과입니다. 원문 확인 또는 사용자 승인은 포함하지 않습니다.</p><table><tr><th>파일</th><th>상태</th><th>반영</th><th>보류값 / 필수 누락 / 불일치 / 미검증</th><th>DCF</th><th>결과</th></tr>'+rows+'</table>'))
  write(manifest,body)
 }
 return {results,rebuilt}
}
export function autoRun(args){
 const watch=args.includes('--watch'),paths=args.filter(s=>s!=='--watch')
 let last
 function run(){
  const {results,rebuilt}=batch(...paths)
  const state=JSON.stringify(results)
  if(last!==state||rebuilt){
   console.log(path.resolve(paths[1]??'private/results','index.html'),'· 새로 계산',rebuilt)
   for(const r of results)console.log(r.name,r.state,r.error??r.dcf)
   last=state
  }
  if(!watch&&results.some(r=>r.error||r.failed||r.missing))process.exitCode=1
 }
 run()
 if(watch)setInterval(()=>{try{run()}catch(e){console.error(e.message)}},5000)
}
