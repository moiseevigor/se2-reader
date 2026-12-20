const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const start='http://127.0.0.1:8766/#book=0&claim=3&mode=article'
async function check(browser,width,checkReviews){
 const p=await browser.newPage({viewport:{width,height:820}})
 p.setDefaultTimeout(7500)
 const errors=[]
 p.on('pageerror',err=>errors.push(err.message))
 const click=selector=>p.locator(selector).first().click()
 await p.goto(start)
 await click('#reader [data-extrema]')
 assert.equal(await p.isVisible('#evidence'),false)
 for(const answer of ['yes','no']){
  await click('[data-answer='+answer+']')
  assert.match(await p.innerText('.challenge p'),/−p₀\/2 \+ K/)
 }
 const buttons=await p.locator('#extrema [data-position]').all()
 assert.equal(buttons.length,16)
 const paths={}
 for(const button of buttons){
  await button.click()
  const key=await button.getAttribute('data-position')
  await p.waitForSelector('.positionReview')
  const path=await p.getAttribute('.inspection .active','data-route')
  assert.ok(path.startsWith('value/'),key)
  paths[key]=path
  assert.equal(await p.locator('#modal').evaluate(x=>x.scrollWidth-x.clientWidth),0)
  await click('.positionReview > summary')
  await p.fill('.positionReview [name=reviewer]','Fixture '+key)
  await p.selectOption('.positionReview select','Uncertain')
  await p.fill('.positionReview textarea','Synthetic round trip')
  await click('.positionReview form button')
  assert.match(await p.innerText('.positionReview [role=status]'),/saved/)
 }
 assert.notEqual(paths['3,1'],paths['3,3'])
 await click('.passage')
 await p.waitForSelector('#reader [data-clause=extrema].selectedLink')
 await click('#review')
 await click('#positionReviews summary')
 const download=p.waitForEvent('download')
 await click('#exportPositions')
 const data=JSON.parse(fs.readFileSync(await (await download).path()))
 assert.equal(checkReviews(data).positions,16)
 const lower=data.reviews.find(r=>r.target.position==='3,1').target
 assert.equal(lower.reference,"mul_right_inj'")
 lower.path=paths['3,3']
 assert.throws(()=>checkReviews(data),/different path/)
 await click('#positionReviews button:has-text("Fixture 3,1")')
 await p.waitForSelector('.positionReview')
 assert.equal(await p.getAttribute('.inspection .active','data-route'),paths['3,1'])
 await click('#close')
 await click('#modes [data-mode=lean]')
 await click('#reader [data-clause=extrema]')
 await click('#proof [data-extrema]')
 await p.route('**/terms/extrema.gz',route=>route.fulfill({body:fs.readFileSync(__dirname+'/public/terms/592.gz')}))
 await click('#modal [data-position="2,2"]')
 await p.waitForSelector('.position:has-text("unavailable")')
 assert.equal(await p.locator('.positionReview').count(),0)
 assert.deepEqual(errors,[])
 await p.close()
 console.log(width,'sixteen references, range challenge, swapped path, reopening and stale packet passed')
}
async function run(){
 const {checkReviews}=await import('./check-guide-reviews.mjs')
 const b=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(b,width,checkReviews)}
 finally{await b.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
