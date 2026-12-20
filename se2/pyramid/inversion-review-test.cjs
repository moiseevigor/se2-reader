const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const terms=require('./public/atlas.json')
const start='http://127.0.0.1:8766/#book=2&mode=article&claim='
async function check(browser,width,checkReviews){
 const p=await browser.newPage({viewport:{width,height:820}})
 const errors=[]
 p.on('pageerror',err=>errors.push(err.message))
 p.setDefaultTimeout(6000)
 const review=p.locator('#finder .positionReview')
 async function save(name,verdict){
  await review.locator('input').fill(name)
  await review.locator('select').selectOption(verdict)
  await review.locator('textarea').fill('Synthetic scope assessment '+name)
  await review.locator('form button').click()
  assert.match(await review.locator('[role=status]').innerText(),/saved/)
 }
 for(const [guide,claim,keys] of [['clock',45,[0,1,2,3]],['winding',43,[1227,1232,1226,752,749,751,750]]]){
  await p.goto(start+claim)
  await p.click(guide==='clock'?'.clockGap > summary':'.winding > summary')
  if(guide==='winding')await p.click('.windingLinks summary')
  for(const key of keys){
   const button=p.locator('[data-'+guide+'="'+key+'"]')
   assert.match(await button.innerText(),/No local reviews/)
   await button.click()
   await review.waitFor()
   assert.match(await review.locator('summary').first().innerText(),/No local reviews/)
   await review.locator('summary').first().click()
   await save(guide+key,'Partial support')
   if(key===3)await save('Other reviewer','Disputed')
   await review.locator('.reviewReturn').click()
   await button.waitFor()
   assert.match(await button.innerText(),key===3?/Verdicts differ/:/Partial support/)
   assert.equal(await p.evaluate(()=>reader.scrollWidth-reader.clientWidth),0)
  }
 }
 await p.click('#review')
 await p.click('#positionReviews summary')
 const event=p.waitForEvent('download')
 await p.click('#exportPositions')
 const data=JSON.parse(fs.readFileSync(await (await event).path()))
 assert.deepEqual(checkReviews(data),{records:12,positions:11,positionsWithDifferentVerdicts:1})
 const find=name=>data.reviews.find(r=>r.reviewer===name)
 const rate=find('clock2'),birth=find('clock3')
 assert.equal(rate.target.sha,birth.target.sha)
 assert.notEqual(rate.target.path,birth.target.path)
 for(const field of ['path','reference','explanation','label']){
  const altered=structuredClone(data)
  altered.reviews.find(r=>r.id===birth.id).target[field]=rate.target[field]
  assert.throws(()=>checkReviews(altered))
 }
 const reopen=async name=>{
  await p.locator('#positionReviews .termRow').filter({hasText:name}).click()
  await p.waitForSelector('#finder .positionReview[open]')
 }
 await reopen('clock3')
 assert.equal(await review.locator('blockquote').count(),2)
 assert.equal(await p.locator('#finder .active').getAttribute('data-route'),birth.target.path)
 await p.click('#review')
 await p.click('#positionReviews summary')
 await reopen('winding752')
 assert.equal(await review.locator('blockquote').count(),1)
 await p.route('**/atlas.json',route=>{
  const copy=structuredClone(terms)
  copy[752].quote='Changed excerpt'
  return route.fulfill({json:copy})
 })
 await p.reload()
 await p.waitForSelector('.windingNote')
 assert.equal(await review.count(),0)
 await p.click('#review')
 await p.click('#positionReviews summary')
 await p.locator('#positionReviews .termRow').filter({hasText:'winding752'}).click()
 await p.waitForSelector('#modalTitle:has-text("Review unavailable")')
 assert.deepEqual(errors,[])
 await p.close()
 console.log(width,'11 distinct uses, disagreement, export, same-packet swaps, reopening and stale excerpt passed')
}
;(async()=>{
 const {checkReviews}=await import('./check-guide-reviews.mjs')
 const b=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(b,width,checkReviews)}finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
