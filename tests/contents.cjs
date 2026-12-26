const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const base=process.env.LIVE || 'https://example.test/git-value/'
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  const page=await browser.newPage({viewport:{width:360,height:740}})
  page.setDefaultTimeout(6500)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  if(!process.env.LIVE)await page.route(base+'**',route=>{
   const path=new URL(route.request().url()).pathname.slice('/git-value/'.length)
   return route.fulfill({path:!path||path.endsWith('/')?path+'index.html':path})
  })
  await page.goto(base+'contents/')
  const links='nav[aria-label="보고서 목록"] a'
  await page.locator(links).first().waitFor()
  const urls=await page.locator(links).evaluateAll(as=>as.map(a=>a.href))
  assert.equal(new Set(urls).size,9)
  await page.locator(links).first().click()
  for(const [i,url] of urls.entries()){
   if(url===base+'nongshim/')await page.goto(url+'index.html?test=1#desk')
   const menu=page.locator('site-menu')
   await menu.locator('.bar button').click()
   assert.equal(await menu.locator('[aria-current]').getAttribute('href'),url)
   assert.deepEqual(await menu.locator(links).evaluateAll(as=>as.map(a=>a.href)),urls)
   assert.equal(await menu.locator('.bar a').first().getAttribute('href'),urls.at(i-1))
   assert.ok(await menu.locator('.bar').evaluate(e=>e.scrollWidth<=innerWidth))
   await page.keyboard.press('Escape')
   if(url===base+'ottogi/'){await page.waitForSelector('#flows tr');assert.match(await page.innerText('#value'),/₩358,180/);assert.equal(await page.locator('#ledger tbody tr').count(),78)}
   if(url===base+'report/'){
    const saved=page.waitForEvent('download')
    await page.locator('#save').click()
    const file=await (await saved).path()
    assert.ok(!fs.readFileSync(file,'utf8').includes('contents.js'))
    const offline=await browser.newPage()
    await offline.route('**/*',route=>route.abort())
    await offline.setContent(fs.readFileSync(file,'utf8'))
    await offline.locator('#output table').first().waitFor({timeout:5000})
    await offline.close()
   }
   console.log('OK',url)
   await menu.locator('.bar a').last().click()
  }
  await page.waitForURL(urls[0])
  assert.deepEqual(errors,[])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
