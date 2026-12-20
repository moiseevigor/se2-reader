const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base='http://127.0.0.1:8766/'
async function test(browser,width){
 const page=await browser.newPage({viewport:{width,height:800}})
 const errors=[]
 page.setDefaultTimeout(7500)
 page.on('pageerror',err=>errors.push(err.message))
 const original=base+'#book=0&claim=3&id=591&mode=lean&phrase=591,594&clause=root'
 async function mismatch(url,alter){
  await page.route('**/'+url,async route=>{
   const response=await route.fetch()
   const before=await response.text()
   const body=alter(before)
   assert.notEqual(before,body)
   await route.fulfill({response,body})
  },{times:1})
 }
 async function blocked(host){
  await page.waitForSelector(host+' [data-retry-edition]')
  assert.equal(await page.locator('#proof,.verdict,#reader [data-links],#reader [data-clause]').count(),0)
  assert.ok(await page.isDisabled('#coverage'))
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
  await page.click('#review')
  await page.waitForSelector('#export')
  assert.equal(await page.locator('#form').count(),0)
  await page.click('#close')
 }
 await mismatch('read/0-3.html',s=>s.replace(/exactly one\s+solution/,'at least two solutions'))
 await page.goto(original)
 await blocked('#reader')
 assert.doesNotMatch(await page.innerText('#reader'),/at least two solutions/)
 assert.match(await page.innerText('#reader pre'),/exactly one solution/)
 await page.click('#reader [data-retry-edition]')
 await page.waitForSelector('#reader [data-clause=root]')
 assert.ok(await page.isEnabled('#coverage'))
 await mismatch('conjugate_times_se2.tex',s=>s.replace('exactly one solution','at least two solutions'))
 await page.reload()
 await blocked('#reader')
 assert.equal(await page.locator('#reader pre').count(),0)
 await page.click('#reader [data-retry-edition]')
 await page.waitForSelector('#reader [data-clause=root]')
 await mismatch('read/1-14.html',s=>s+' ')
 await page.goto(base+'#book=1&claim=14&mode=article')
 await blocked('#reader')
 await page.click('#reader [data-retry-edition]')
 await page.waitForSelector('#reader .prose')
 await page.route('**/first_caustic_se2.pdf',route=>route.fulfill({body:'wrong edition'}),{times:1})
 await page.click('#format')
 await blocked('#paper')
 await page.evaluate(()=>document.getElementById('prev').click())
 assert.ok(await page.isVisible('#paper [data-retry-edition]'))
 await page.click('#paper [data-retry-edition]')
 await page.waitForSelector('#paper .page')
 await page.waitForSelector('#referenceStatus',{state:'attached'})
 assert.match(await page.textContent('#referenceStatus'),/not checked in article mode/)
 assert.equal(await page.locator('#proof').count(),0)
 await page.click('#format')
 await page.waitForSelector('#reader .prose')
 await mismatch('read/editions.json',s=>{
  const index=JSON.parse(s)
  index['1-14'].links=[-1]
  return JSON.stringify(index)
 })
 await page.reload()
 await blocked('#reader')
 await page.click('#reader [data-retry-edition]')
 await page.waitForSelector('#reader .prose')
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'changed conclusion, source, ordinary statement, PDF, links and retry passed')
}
async function run(){
 const browser=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await test(browser,width)}
 finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
