const assert=require('node:assert/strict')
const fs=require('node:fs')
const {chromium}=require('playwright')
const start='http://127.0.0.1:'+(process.env.ATLAS_PORT||8766)+'/#book=1&claim=32&mode=article'
async function check(browser,width){
 const page=await browser.newPage({viewport:{width,height:800}})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.setDefaultTimeout(10000)
 page.on('requestfailed',r=>console.warn(r.url(),r.failure()))
 await page.goto(start)
 const guide=page.locator('.incidence')
 await guide.locator('summary').first().click()
 assert.equal(await page.isVisible('#evidence'),false)
 await guide.locator('details summary').first().click()
 assert.match(await guide.innerText(),/left peak is higher/)
 await guide.locator('details summary').last().click()
 assert.match(await guide.innerText(),/15,777 deferred/)
 for(const [claim,id,name,n] of [[31,355,'test',2],[32,356,'test',1],[33,1638,'ordered',1],[34,567,'generic',2]]){
  if(claim!==32){
   await page.click('[data-fold="1,'+claim+'"]')
   await page.waitForSelector('#reader[data-key="1-'+claim+'"] .incidence')
   await guide.locator('summary').first().click()
  }
  await page.click('[data-premise]')
  const why=page.locator('#finder .why')
  await why.waitFor()
  assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('id'),String(id))
  assert.equal(await why.locator('button[data-route]').count(),n)
  for(let k=1;k<=n;k++){
   await why.getByText('Use '+k,{exact:true}).click()
   assert.match(await page.innerText('.termTree'),new RegExp('↖ '+name))
   assert.equal(await why.locator('[aria-current]').textContent(),'Use '+k)
   const check=await page.evaluate(async()=>{
    const {follow,fetchTerm}=await import('./term.js')
    const q=new URLSearchParams(location.hash.slice(1)),id=q.get('id')
    const terms=await fetch('atlas.json').then(r=>r.json())
    const z=await fetchTerm(id,terms[id])
    const {node,scope}=follow(z,q.get('route'))
    return z.kind[node]===0&&scope[z.payloads[node].index].path===
     document.querySelector('#finder .why button[data-route]').dataset.route
   })
   assert(check)
   const review=page.locator('#finder .positionReview')
   assert.match(await review.locator('summary').first().innerText(),/No local reviews/)
   await review.locator('summary').first().click()
   const save=async(name,status)=>{
    await review.locator('input').fill(name)
    await review.locator('select').selectOption(status)
    await review.locator('textarea').fill('Synthetic scope note '+name)
    await review.locator('form button').click()
    assert.match(await review.locator('[role=status]').innerText(),/saved/)
   }
   await save('Fixture '+claim+'-'+k,k===1?'Disputed':'Partial support')
   if(claim===31&&k===1){
    await save('Fixture second','Supports this step')
    assert.match(await review.innerText(),/Verdicts differ/)
   }
   assert.match(await page.textContent('.verdict'),/Nobody has judged/)
   assert.equal(await page.locator('#content').evaluate(el=>el.scrollWidth-el.clientWidth),0)

  }
  if(claim===33)await page.reload()
  await page.click('[data-show-premise]')
  assert.equal(await page.evaluate(()=>document.activeElement.hasAttribute('data-premise')),true)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
  if(claim!==32){
   await page.click('[data-caller]')
   await page.waitForSelector('#reader[data-key="1-32"] .incidence[open]')
   assert.equal(await page.evaluate(()=>document.activeElement.dataset.fold),'1,'+claim)
  }
 }
 await page.click('#review')
 await page.click('#positionReviews summary')
 const event=page.waitForEvent('download')
 await page.click('#exportPositions')
 const data=JSON.parse(fs.readFileSync(await (await event).path()))
 const {checkReviews}=await import('./check-guide-reviews.mjs')
 assert.deepEqual(checkReviews(data),{records:7,positions:6,positionsWithDifferentVerdicts:1})
 const first=data.reviews.find(r=>r.reviewer==='Fixture 31-1')
 const second=data.reviews.find(r=>r.reviewer==='Fixture 31-2')
 assert.notEqual(first.target.path,second.target.path)
 assert.equal(first.target.binder,second.target.binder)
 for(const key of ['binder','path','node','manuscript','sha','label','line','explanation']){
  const altered=structuredClone(data)
  altered.reviews[0].target[key]='changed'
  assert.throws(()=>checkReviews(altered))
 }
 await page.locator('#positionReviews .termRow').filter({hasText:'Fixture 31-1'}).click()
 await page.waitForSelector('#finder .positionReview[open]')
 assert.match(await page.innerText('#finder .positionReview'),/Verdicts differ/)
 assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('route'),first.target.path)
 await page.locator('#finder .why').getByText('Assumption',{exact:true}).click()
 assert.match(await page.innerText('#finder .inspection'),/Verdicts differ[\s\S]*Partial support/i)
 await page.evaluate(record=>{
  record.target.explanation='Stale explanation'
  localStorage.setItem('atlas-se2-position-v1/'+record.id,JSON.stringify(record))
 },second)
 await page.click('#review')
 await page.click('#positionReviews summary')
 await page.locator('#positionReviews .termRow').filter({hasText:'Fixture 31-2'}).click()
 await page.waitForSelector('#finder .positionReview[open]')
 assert.match(await page.innerText('#finder .positionReview'),/does not match/)
 assert.equal(await page.locator('#finder .positionReview blockquote').count(),0)
 await page.goto(start)
 await page.waitForSelector('#reader[data-key="1-32"] .incidence')
 if(!await page.locator('.incidence').evaluate(el=>el.open))await page.click('.incidence > summary')
 await page.route('**/terms/356.gz',route=>route.fulfill({status:404}))
 await page.click('[data-premise]')
 await page.waitForSelector('#proof [role=alert]')
 assert.equal(await page.locator('#finder .why').count(),0)
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'four stops, six scoped uses, seven local reviews, export, stale notes, reload, return and missing packet passed')
}
;(async()=>{
 const b=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(b,width)}finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
