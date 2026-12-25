const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
;(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
const p=await b.newPage({viewport:{width:390,height:844}})
p.setDefaultTimeout(8000)
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
if(!process.env.LIVE)await p.route('https://example.test/chrw/**',r=>r.fulfill({path:path.resolve('chrw',new URL(r.request().url()).pathname.split('/').pop()||'index.html')}))
await p.goto(process.env.LIVE||'https://example.test/chrw/')
console.log(await p.innerText('#answer'),await p.innerText('#cases'))
assert.match(await p.innerText('#answer'),/14.75%.*121.10/)
assert.equal(await p.evaluate(()=>document.body.scrollWidth),390)
await p.fill('#pe','18')
assert.match(await p.innerText('#answer'),/17.19%/)
await p.click('[href="audit.html"]')
await p.waitForSelector('#summary')
assert.match(await p.innerText('#output'),/112 \/ 112/)
assert.match(await p.innerText('#output'),/백만 USD/)
await p.click('.fin [data-key="sales"][data-year="2025"]')
assert.match(await p.innerText('#drawer'),/16232763000/)
assert.deepEqual(errors,[])
}finally{await b.close()}
})()
