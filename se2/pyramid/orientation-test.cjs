const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url='http://127.0.0.1:8766/#book=0&claim=1&id=1416&mode=article'
async function check(browser,width){
 const page=await browser.newPage({viewport:{width,height:780}})
 page.setDefaultTimeout(5000)
 const errors=[],requests=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(r.url().includes('/terms/'))requests.push(r.url())})
 await page.goto(url)
 await page.locator('.slopeGuide > summary').click()
 const card=page.locator('.orientation')
 await card.locator(':scope > summary').click()
 for(const choice of ['up','down']){
  await card.locator('[data-answer='+choice+']').click()
  assert.match(await card.locator('[role=status]').innerText(),choice==='up'?/Check/:/Correct/)
 }
 assert.deepEqual(requests,[])
 const buttons=card.locator(':scope > div > div > button')
 const panel=card.locator('section')
 if(width===390){
  await page.route('**/terms/orientation.gz',async route=>{
   const response=await route.fetch()
   await route.fulfill({response,body:require('node:zlib').gzipSync('{}')})
  },{times:1})
  await buttons.first().click()
  await panel.getByText(/Could not verify/).waitFor()
 }
 const paths=new Set()
 const expected=['OfNat.ofNat','Neg.neg','SBracket.ε','SBracket.ε','SBracket.hasDerivAt_u','JacobiData.slope_bound_abs','SBracket.ε_zp_pos','SBracket.one_le_ε_deriv_u','SBracket.one_le_uup']
 for(const [i,name] of expected.entries()){
  const button=buttons.nth(i)
  await button.evaluate(b=>b.scrollIntoView({block:'center'}))
  const before=await button.boundingBox()
  await button.click()
  await panel.locator('[data-back]').waitFor()
  const active=panel.locator('.branch .active')
  const path=await active.getAttribute('data-route')
  assert((await panel.locator('.branch').first().innerText()).includes(name),name)
  paths.add(path)
  await panel.getByText(/Parent ·/).click()
  await panel.getByText('Cited occurrence').click()
  assert.equal(await active.getAttribute('data-route'),path)
  assert(await page.locator('#reader').evaluate(r=>r.scrollWidth<=r.clientWidth))
  await panel.locator('[data-back]').click()
  assert(Math.abs((await button.boundingBox()).y-before.y)<2)
  assert(await button.evaluate(b=>b===document.activeElement&&b.getBoundingClientRect().bottom>0))
 }
 assert.equal(paths.size,8)
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'passed')
}
;(async()=>{
 const browser=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(browser,width)}
 finally{await browser.close()}
})()
