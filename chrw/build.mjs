/* @intent 공통 매핑 엔진을 통과한 연간 실적에 당기 9개월을 더하고 전년 9개월을 차감한다. 기말 잔액은 합산하지 않는다.
운영 현금에서 유형자산 및 소프트웨어 투자를 빼며 인수 대금은 별도다. 향후 합병 효과는 순주당이익 성장률에 포함해 시험한다. */
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {transform} from '../report/transform.mjs'
import {automate} from '../report/auto.mjs'
import {html} from '../report/build.mjs'
const read=f=>fs.readFileSync(new URL(f,import.meta.url),'utf8')
const write=(f,s)=>process.argv.includes('--check')?assert.equal(read(f),s):fs.writeFileSync(new URL(f,import.meta.url),s)
const text=read('input/CHRW.json'),data={rows:JSON.parse(text)},m=JSON.parse(read('market.json'))
const config=automate(data,'CHRW',JSON.parse(read('input/CHRW.json.rules.json')))
const {sections,records}=transform(data,config)
assert.equal(records.length,112)
assert.ok(records.every(r=>r.value!=null))
const checks=sections.flatMap(s=>s.checks)
assert.equal(checks.filter(c=>c.state==='일치').length,14)
assert.ok(!checks.some(c=>c.state==='불일치'))
const get=(scope,y,k)=>sections.find(s=>s.scope===scope).cells.get(y+'/'+k).value
const annual=(y,k)=>get('연간',y,k),nine=(y,k)=>get('1~9월',y,k)
const ttm=k=>annual(2025,k)+nine(2026,k)-nine(2025,k)
const eps=+ttm('eps').toFixed(2)
assert.equal(eps,5.57)
const f=(v,n=1)=>v.toLocaleString('en-US',{maximumFractionDigits:n,minimumFractionDigits:n})
const pct=v=>f(v*100)+'%'
const tr=cells=>'<tr>'+cells.map(c=>'<td>'+c+'</td>').join('')+'</tr>'
const row=(label,fn)=>tr([label,...['sales','ebit','profit','cfo','fcf','eps'].map(k=>k==='fcf'?f(fn('cfo')-fn('ppe')-fn('software')):f(fn(k),k==='eps'?2:1))])
const a=m.Q3_2026_NAST
const peer=({symbol,op2025_9m,op2026_9m,pe,close,high52,source})=>tr(['<a href="'+source+'">'+symbol+'</a>',pct(op2026_9m/op2025_9m-1),f(pe,2)+'배','<a href="https://stockanalysis.com/stocks/'+symbol.toLowerCase()+'/">'+pct(close/high52-1)+'</a>'])
// @intent 인수 전 독립 기업 기준. 분기 말 잔액과 공시 표지의 발행주식 수는 기간 합산하지 않는다.
const dcf={year:2026,month:9,sales:ttm('sales'),ebit:ttm('ebit'),quote:m.close,
 shares:m.EntityCommonStockSharesOutstanding?.val/1e6,cash:nine(2026,'cash'),debt:nine(2026,'debt'),minority:0,
 reserve:0,rate:4,w:9,tax:24,incremental:20,growth:2.5,roic:12}
const index=read('template.html').replace('@dcf',JSON.stringify(dcf)).replace('@financials',[
 ...[2021,2022,2023,2024,2025].map(y=>row(y,k=>annual(y,k))),
 ...[2025,2026].map(y=>row(y+' 1~9월',k=>nine(y,k))),row('최근 12개월',ttm)
].join('')).replace('@peers',[{symbol:'CHRW',op2025_9m:nine(2025,'ebit'),op2026_9m:nine(2026,'ebit'),pe:m.close/eps,...m,source:m.filing},...m.peers].map(peer).join(''))
.replace('@productivity',pct((1+a.volumePct/100)*a.staff2025/a.staff2026-1))
.replace('@coupon',f(m.bondsUSDmillionsAndCoupons.reduce((v,[amt,r])=>v+amt*r,0)))
.replace('@eps',eps).replace('@price',m.close).replace('@dividend',m.dividend)
.replace(/@link_(\w+)/g,(_,k)=>m[k])
write('index.html',index)
write('audit.html',html([{text,name:'C.H. Robinson · CHRW',config}],true))
console.log('CHRW',eps,ttm('ebit'),ttm('cfo')-ttm('software')-ttm('ppe'))

import {snapshot} from '../contents/snapshot.mjs'
snapshot('chrw',[2021,2022,2023,2024,2025].map(y=>[y,annual(y,'cfo')-annual(y,'ppe')-annual(y,'software')]),dcf)
