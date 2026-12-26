/* @intent 영업현금에서 투자지출을 뺀 실적 지표와 NOPAT 기반 추정 FCFF를 구분한다. 기본 모형에는 AI 항목을 넣지 않고 영업가치와 순금융자산을 합산한 뒤 AI 관련 손실만 따로 차감한다. */
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {automate} from '../report/auto.mjs'
import {transform} from '../report/transform.mjs'
import {html} from '../report/build.mjs'
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8')
const save=(f,t)=>process.argv.includes('--check')?assert.ok(read(f)===t,f):fs.writeFileSync(new URL(f,import.meta.url),t)
const fmt=v=>v.toLocaleString('en-US',{maximumFractionDigits:1})
const tr=a=>'<tr>'+a.map(v=>'<td>'+v+'</td>').join('')+'</tr>'
const bundles=[],results={}
for(const name of ['CPRT','WM','RSG']){
 const file='input/'+name+'.json',text=read(file),data={rows:JSON.parse(text)},config=automate(data,name,JSON.parse(read(file+'.rules.json')))
 const {records,sections}=transform(data,config)
 assert(records.every(r=>r.value!=null)&&sections.every(s=>!s.missing.length))
 bundles.push({text,name,config})
 results[name]=sections.flatMap(s=>s.years.map(y=>{
  const get=k=>s.cells.get(y+'/'+k).value
  return {y,sales:get('sales'),op:get('ebit'),profit:get('profit'),cfo:get('cfo'),cap:get('capex'),fcf:get('cfo')-get('capex'),buy:get('buy')}
 }))
}
const history=results.CPRT.slice(0,5),[before,now]=results.CPRT.slice(5)
const ttm=k=>history.at(-1)[k]+now[k]-before[k]
const rows=Object.entries(results).map(([k,a])=>{
 const five=a.slice(0,5),sum=key=>five.reduce((s,r)=>s+r[key],0)
 const margin=sum('fcf')/sum('sales')
 console.log(k,margin,sum('fcf'),five.map(r=>r.fcf))
 return tr([k,five[0].y+'–'+five[4].y,fmt(sum('fcf')),fmt(100*margin)+'%',fmt(sum('buy')),five.filter(r=>r.fcf>0).length+'/5'])
}).join('')
const stats=history.map(a=>tr([a.y,...['sales','op','cfo','cap','fcf'].map(k=>fmt(a[k]))])).join('')+tr(['최근 12개월',...['sales','op','cfo','cap','fcf'].map(k=>fmt(ttm(k)))])
assert.equal(ttm('op').toFixed(3),'1586.320')
save('audit.html',html(bundles,true))
save('index.html',read('template.html').replace('@rows',rows).replace('@history',stats).replace('@op',ttm('op').toFixed(3)))
