const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const base='http://127.0.0.1:8766/'
const kernel='#book=1&claim=2&id=155&mode='
async function exercise(browser,width){
 const page=await browser.newPage({viewport:{width,height:810}})
 page.setDefaultTimeout(7500)
 const requests=[],errors=[]
 page.on('request',req=>requests.push(new URL(req.url()).pathname))
 page.on('pageerror',err=>errors.push(err.message))
 await page.goto(base+kernel+'article')
 await page.waitForSelector('.kernelGuide')
 assert(!requests.includes('/axioms.json'))
 await page.click('#review')
 await page.click('#modal .axioms summary')
 await page.waitForSelector('#modal .axioms:has-text("3 listed")')
 assert.match(await page.innerText('#modal .axioms'),/hypotheses/)
 assert.match(await page.innerText('#reviewReference'),/not checked/)
 assert(!requests.some(path=>path.startsWith('/terms/')))
 await page.click('#close')
 await page.click('[data-mode=lean]:is(button)')
 if(width<960)await page.click('button[data-panel=evidence]')
 const box=page.locator('.technical .axioms')
 for(const [b,c,id,names] of [[1,2,155,['Classical.choice','Quot.sound','propext']],[2,36,554,[]],[1,24,1404,['propext']],[1,24,1403,[]]]){
  if(id!==155)await page.goto(base+'#book='+b+'&claim='+c+'&id='+id+'&mode=lean')
  await page.waitForSelector('.technical .axioms:has-text("'+names.length+' listed")',{state:'attached'})
  await page.locator('.technical > summary').click()
  await box.locator('summary').click()
  assert.deepEqual(await box.locator('code').allTextContents(),names)
  assert.match(await box.innerText(),/full import was unavailable/)
  assert.equal(await page.locator('#content').evaluate(el=>el.scrollWidth-el.clientWidth),0)
 }
 assert.equal(requests.filter(path=>path==='/axioms.json').length,1)
 for(const file of ['axioms.json','atlas.json']){
  await page.route('**/'+file,async route=>{
   const response=await route.fetch()
   await route.fulfill({response,body:await response.text()+' '})
  })
  await page.reload()
  if(width<960)await page.click('button[data-panel=evidence]')
  await page.waitForSelector('.technical .axioms summary:has-text("Archived axioms unavailable")',{state:'attached'})
  assert.match(await page.textContent('#referenceStatus'),/matched/)
  assert.equal(await box.locator('code').count(),0)
  await page.unroute('**/'+file)
 }
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'three axiom sets, article review, no premature term requests and two stale files passed')
}
;(async()=>{
 const b=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await exercise(b,width)}
 finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
