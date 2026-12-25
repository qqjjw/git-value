const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path')
;(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
const p=await b.newPage({viewport:{width:390,height:844}})
p.setDefaultTimeout(7000)
if(!process.env.LIVE)await p.route('https://example.test/cprt/**',r=>r.fulfill({path:path.resolve('cprt',new URL(r.request().url()).pathname.split('/').pop()||'index.html')}))
await p.goto(process.env.LIVE||'https://example.test/cprt/')
const base=await p.innerText('#value'),flows=await p.innerText('#flows'),net=await p.innerText('#net')
console.log(base,net)
await p.click('#stress')
assert.equal(await p.innerText('#flows'),flows)
assert.equal(await p.innerText('#value'),base)
assert.notEqual(await p.innerText('#net'),net)
console.log(await p.innerText('#net'))
await p.click('[type=reset]')
await p.waitForTimeout(100)
assert.equal(await p.innerText('#net'),net)
await p.click('a[href="audit.html"]')
for(const [i,n] of [[0,42],[1,30],[2,30]]){
 await p.selectOption('#sample',String(i))
 assert.ok((await p.innerText('#output')).includes(n+' / '+n))
}
}finally{await b.close()}
})()
