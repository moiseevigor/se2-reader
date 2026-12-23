const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const targets=require('./public/guide-index.json')
const base='http://127.0.0.1:8766/'
const hash='#book=1&claim=2&id=155&mode='
const rows=[
 ['kernel','0','Disputed','Check the scalar rewrite <img src="/private">'],
 ['kernel','0','Supports this step','Agrees on the rewrite'],
 ['kernel','18','Supports this step','Uses the vector equation'],
 ['kernel','3','Disputed','Obsolete interpretation'],
 ['roots','3,1','Disputed','Only the time formula'],
 ['continuity','3,0','Uncertain','Only continuity']
].map(([guide,position,status,reason],i)=>{
 const target=targets.find(t=>t.guide===guide&&t.position===position)
 assert.ok(target)
 return {target:i===3?{...target,path:'value'}:target,status,reason}
})
async function run(browser,width){
 const page=await browser.newPage({viewport:{width,height:800}})
 const requests=[],errors=[]
 page.setDefaultTimeout(6000)
 page.on('pageerror',err=>errors.push(err.message))
 page.on('request',req=>requests.push(new URL(req.url()).pathname))
 await page.addInitScript(rows=>{
  for(const [i,row] of rows.entries()){
   const id=crypto.randomUUID()
   localStorage.setItem('atlas-se2-position-v1/'+id,JSON.stringify({...row,id,date:new Date().toISOString(),reviewer:'Fixture '+i}))
  }
 },rows)
 const click=s=>page.locator(s).first().click()
 const selection='[data-links="155,600"]'
 await page.goto(base+hash+'article')
 await click('[data-links="582"]')
 assert.equal(await page.locator('#modal .passageReviews').count(),0)
 await click('#close')
 async function check(host){
  const box=page.locator(host+' .passageReviews')
  const summary=box.locator('summary')
  await box.locator('section').first().waitFor({state:'attached'})
  assert.match(await summary.textContent(),/2 proof positions · 1 disputed · 1 with differing verdicts · 1 unmatched/)
  await summary.click()
  assert.match(await box.innerText(),/Agrees on the rewrite/)
  assert.match(await box.innerText(),/Uses the vector equation/)
  assert.doesNotMatch(await box.innerText(),/Obsolete|continuity/)
  assert.equal(await box.locator('img').count(),0)
  assert.equal(await page.locator(host).evaluate(el=>el.scrollWidth-el.clientWidth),0)
 }
 const formula=page.locator(selection).first()
 await formula.scrollIntoViewIfNeeded()
 const rect=await formula.boundingBox()
 await page.mouse.click(rect.x+rect.width/2,rect.y+rect.height/2)
 await check('#modal')
 assert.equal(requests.some(p=>p.startsWith('/terms/')),false)
 await click('#modal .passageReviews button')
 await page.waitForSelector('#finder .positionReview[open]')
 assert.equal(await page.getAttribute('#finder .termTree .active','data-route'),rows[0].target.path)
 assert.equal(await page.locator('#finder .positionReview blockquote').count(),2)
 if(width<=960)await click('button[data-panel=article]')
 await click('#returnPath button')
 await page.waitForSelector('main[data-mode=article]')
 await page.goto(base+hash+'lean')
 await page.waitForSelector('#proof[data-ready]',{state:'attached'})
 await page.locator(selection).first().press('Enter')
 await check('#content')
 assert.match(await page.textContent('.about'),/0\/6 declaration links reviewed/)
 await page.goto(base+'#book=0&claim=3&mode=article')
 await page.waitForSelector('main[data-mode=article] [data-clause=time]')
 await click('[data-clause=time]')
 await click('#modal .passageReviews[data-attention] summary')
 assert.match(await page.innerText('#modal .passageReviews'),/Only the time formula/)
 assert.doesNotMatch(await page.innerText('#modal .passageReviews'),/Only continuity/)
 await click('#modal .passageReviews button')
 await page.waitForSelector('#modal .positionReview[open]')
 assert.match(await page.innerText('#modal .positionReview'),/Only the time formula/)
 await click('#close')
 await page.route('**/guide-index.json',r=>r.fulfill({json:[]}))
 await click('[data-clause=time]')
 await page.waitForSelector('#modal .passageReviews:has-text("unavailable")')
 assert.equal(await page.locator('#modal .passageReviews button').count(),0)
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'conflict, stale route, declaration and clause scope, exact reopen and unavailable index passed')
}
;(async()=>{
 const b=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await run(b,width)}
 finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
