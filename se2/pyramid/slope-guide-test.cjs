const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url='http://127.0.0.1:8766/#book=0&claim=3&id=589&mode=article'
async function check(browser,width){
 const page=await browser.newPage({viewport:{width,height:780}})
 page.setDefaultTimeout(7500)
 const errors=[],requests=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(r.url().includes('/terms/'))requests.push(r.url())})
 await page.goto(url)
 const origin=page.locator('.prose a[data-pick="0,1"]').first()
 await origin.click()
 const guide=page.locator('.slopeGuide')
 await guide.locator(':scope > summary').click()
 assert.match(await page.innerText('#callerUse'),/T₁, T₂ and s are positive/)
 const select=guide.locator('select')
 for(const [i,answer] of ['1.25','−1.25','1.25','1','invalid'].entries()){
  await select.selectOption(String(i))
  const explanation=await guide.locator('output span').innerText()
  assert(explanation.includes(i===4?'sum cancels':'u′ = '+answer+'.'))
  assert(await page.locator('#reader').evaluate(r=>r.scrollWidth<=r.clientWidth))
 }
 assert.deepEqual(requests,[])
 const expected=['JacobiData.T1_T2_same_sign','JacobiData.T1_mul_T2','RiccatiDeficit.weight','RiccatiDeficit.weight','RiccatiDeficit.unit_slope_iff','JacobiData.Hp_ne_of_H_zero']
 const seen=new Set()
 for(const [i,name] of expected.entries()){
  const link=guide.locator('[data-slope="'+i+'"]')
  await link.click()
  const back=page.locator('#finder .slopeNote [data-caller]')
  await back.waitFor()
  if(i===2)await page.reload()
  const active=page.locator('#finder .termTree .active')
  assert((await active.innerText()).includes(name))
  const path=await active.getAttribute('data-route')
  assert.equal(path,new URLSearchParams(new URL(page.url()).hash.slice(1)).get('route'))
  seen.add(path)
  assert.equal(path.startsWith('type/'),i===2||i===3)
  await back.click()
  await page.waitForSelector('main[data-mode=article] .slopeGuide[open]')
  assert.equal(await select.inputValue(),'4')
  await page.waitForSelector('[data-slope="'+i+'"]:focus')
 }
 assert.equal(seen.size,6)
 const mismatches=await page.evaluate(async()=>{
  const {slopeGuide}=await import('./slope-guide.js')
  const [books,terms,fragment]=await Promise.all([fetch('books.json').then(r=>r.json()),fetch('atlas.json').then(r=>r.json()),fetch('read/0-1.html').then(r=>r.text())])
  terms[1416].sha='altered'
  const book=books[0],claim=book.claims[1]
  return [!!await slopeGuide(book,claim,fragment+' ',terms),!!(await slopeGuide(book,claim,fragment,terms)).querySelector('button')]
 })
 assert.deepEqual(mismatches,[false,false])
 await page.locator('[data-caller]').first().click()
 await origin.waitFor()
 assert(await origin.evaluate(el=>el===document.activeElement))
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'five sign cases, six positions, altered editions, nested return and reload passed')
}
;(async()=>{
 const b=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(b,width)}
 finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
