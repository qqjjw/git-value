import {chromium} from 'playwright'
import fs from 'node:fs/promises'
import path from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const [exchange,ticker,folder,mode]=process.argv.slice(2)
assert([exchange,ticker].every(s=>s&&/^[a-z0-9._-]+$/i.test(s)&&!/^\.+$/.test(s))&&folder&&(!mode||mode==='--offline'),
 'Usage: node capture.mjs krx 004370 /private/output [--offline]')
const symbol=exchange.toUpperCase()+':'+ticker.toUpperCase()
const base='https://www.alphaspread.com/security/'+exchange.toLowerCase()+'/'+ticker.toLowerCase()+'/financials/'
const anchors={
 'income-statement':['Revenue','Net Income'],
 'balance-sheet':['Total Assets','Total Liabilities','Total Equity'],
 'cash-flow-statement':['Cash from Operating Activities','Cash from Investing Activities','Cash from Financing Activities']
}
const out=name=>path.join(folder,name)
await fs.mkdir(folder,{recursive:true,mode:0o700})
const save=(file,data)=>fs.writeFile(out(file),data,{flag:'wx',mode:0o600})
const report={symbol,source:'Alpha Spread',precision:'Displayed values only. Preserve suffixes, parentheses, and missing marks.',statements:[]}
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined})
try{
 const page=await browser.newPage({javaScriptEnabled:false,serviceWorkers:'block'})
 await page.route('**/*',route=>!mode&&route.request().resourceType()==='document'&&route.request().frame()===page.mainFrame()&&route.request().url().startsWith(base)?route.continue():route.abort())
 for(const [id,required] of Object.entries(anchors)){
  const file=id+'.html',url=base+id
  if(!mode){
   const res=await page.goto(url,{waitUntil:'domcontentloaded',timeout:45000})
   assert(res?.status()===200&&page.url()===url&&res.headers()['content-type']?.includes('text/html'),'Unexpected response. Stop and inspect access.')
   await save(file,await res.body())
  }
  const bytes=await fs.readFile(out(file))
  const html=bytes.toString('utf8')
  assert(html.includes(symbol),'Issuer mismatch: '+symbol)
  // Parse the saved response in an inert document without running site scripts.
  const result=await page.evaluate(text=>{
   const doc=new DOMParser().parseFromString(text,'text/html')
   const table=doc.querySelector('table.statements-table__table')
   if(!table)throw Error('Statement table unavailable')
   const get=e=>e.textContent.trim()
   const years=Array.from(table.querySelectorAll('.statements-table__period-name'),get)
   const dates=Array.from(table.querySelectorAll('time'),e=>e.dateTime)
   const currency=doc.querySelector('.statements-table__scale-currency')?.textContent.trim()
   const rows=Array.from(table.rows).filter(r=>r.querySelector('td')).map(r=>{
    const label=get(r.querySelector('.statements-table__row-label'))
    const cells=Array.from(r.querySelectorAll('td.statements-table__value'),c=>({display:get(c),missing:c.classList.contains('is-missing'),note:c.title}))
    return {label,cells}
   })
   return {title:doc.title,years,dates,currency,rows}
  },html)
  const {years,dates,currency,rows}=result
  assert(currency&&years.length===10&&dates.length===10&&rows.length,'Expected ten annual columns')
  years.forEach((y,i)=>{
   assert(/^FY\d{4}$/.test(y)&&+y.slice(2)===+years[0].slice(2)+i&&/^\d{4}-\d\d-\d\d$/.test(dates[i])&&(!i||dates[i]>dates[i-1]),'Period mismatch')
  })
  if(report.statements.length){
   assert.deepEqual(years,report.statements[0].years)
   assert.deepEqual(dates,report.statements[0].dates)
   assert.equal(currency,report.statements[0].currency)
  }
  for(const r of rows){
   assert(r.label&&r.cells.length===10,r.label+' incomplete')
   for(const c of r.cells)assert(c.missing?/^[—–-]?$/.test(c.display):/^[−(+-]?[\d.,\s]+[KMBT%]?\)?$/i.test(c.display)&&/\d/.test(c.display),'Unexpected value '+c.display)
  }
  for(const name of required)assert(rows.some(r=>r.label===name&&r.cells.every(c=>!c.missing)),id+' missing '+name)
  const missing=rows.flatMap(r=>r.cells).filter(c=>c.missing).length
  const entry={id,url,file,fileModified:(await fs.stat(out(file))).mtime.toISOString(),sha256:createHash('sha256').update(bytes).digest('hex'),title:result.title,years,dates,currency,accounts:rows.length,missing}
  report.statements.push(entry)
  await save(id+'.json',JSON.stringify(result,null,2))
  console.log(id,years[0],years.at(-1),currency,rows.length,'rows;',missing,'missing')
 }
 await save('manifest.json',JSON.stringify(report,null,2))
}finally{await browser.close()}
