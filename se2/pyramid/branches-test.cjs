const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const start='http://127.0.0.1:8766/#book=0&claim=3&mode=article'
async function check(browser,width,checkReviews){
 const p=await browser.newPage({viewport:{width,height:820}})
 p.setDefaultTimeout(7500)
 const errors=[]
 p.on('requestfailed',r=>console.error(r.url(),r.failure()))
 p.on('pageerror',err=>errors.push(err.message))
 const click=selector=>p.locator(selector).first().click()
 await p.goto(start)
 await click('#reader [data-clause=branches]')
 await p.waitForSelector('#modal [data-locate="594"]')
 assert.match(await p.innerText('#modal [data-locate="594"]'),/Clause match/i)
 assert.match(await p.innerText('#modal [data-locate="596"]'),/Consequence · phase pair/i)
 assert.match(await p.innerText('#modal [data-locate="595"]'),/Consequence · phase count/i)
 await click('#close')
 await click('#reader [data-branches]')
 assert.equal(await p.isVisible('#evidence'),false)
 const slider=p.locator('#phaseRatio')
 await slider.press('Home')
 for(let n=0;n<=20;n++){
  if(n)await slider.press('ArrowRight')
  const [a,b]=await p.locator('.phaseCircle svg circle[data-plus],.phaseCircle svg circle[data-minus]').evaluateAll(nodes=>nodes.map(el=>[+el.getAttribute('cx'),+el.getAttribute('cy')]))
  assert.equal(a[0],b[0])
  assert.ok(Math.abs(Math.hypot(a[0]-140,a[1]-89)-72)<1e-8)
  assert.ok(Math.abs(a[1]+b[1]-178)<1e-8)
  const together=n===0||n===20
  assert.equal(Math.abs(a[1]-b[1])<1e-8,together)
  assert.equal(await slider.getAttribute('aria-valuetext'),String(n/20))
  assert.ok((await p.innerText('.phaseCircle p')).startsWith(together?'One class':'Two classes'))
 }
 for(const n of [0,20,10]){
  await click('[data-ratio="'+n+'"]')
  assert.equal(await slider.inputValue(),String(n))
 }
 for(const answer of ['yes','no']){
  await click('[data-answer='+answer+']')
  assert.match(await p.innerText('.challenge p'),/loses a phase/)
 }
 const buttons=await p.locator('#branches [data-position]').all()
 assert.equal(buttons.length,14)
 const paths={}
 const controls={'1,0':['Iff.mp'],'2,0':['Iff.mpr','Or.inl'],'2,1':['Iff.mpr','Or.inr']}
 for(const button of buttons){
  await button.click()
  const key=await button.getAttribute('data-position')
  await p.waitForSelector('.positionReview')
  const path=await p.getAttribute('.inspection .active','data-route')
  assert.ok(path.startsWith('value/'),key)
  paths[key]=path
  for(const name of controls[key]||[]){
   await click('.proofContext button:has-text("'+name+'")')
   assert.equal(await p.innerText('.inspection .active b'),name)
   assert.equal(await p.isVisible('.positionReview'),false)
   await click('.inspection .switch button:last-child')
   assert.equal(await p.getAttribute('.inspection .active','data-route'),path)
  }
  assert.equal(await p.locator('#modal').evaluate(x=>x.scrollWidth-x.clientWidth),0)
  await click('.positionReview > summary')
  await p.fill('.positionReview [name=reviewer]','Fixture '+key)
  await p.selectOption('.positionReview select','Uncertain')
  await p.fill('.positionReview textarea','Synthetic round trip')
  await click('.positionReview form button')
  assert.match(await p.innerText('.positionReview [role=status]'),/saved/)
 }
 assert.equal(new Set(Object.keys(controls).map(key=>paths[key])).size,3)
 await click('.passage')
 await p.waitForSelector('#reader [data-clause=branches].selectedLink')
 await click('#review')
 await click('#positionReviews summary')
 const download=p.waitForEvent('download')
 await click('#exportPositions')
 const data=JSON.parse(fs.readFileSync(await (await download).path()))
 assert.equal(checkReviews(data).positions,14)
 const minus=data.reviews.find(r=>r.target.position==='2,1').target
 minus.path=paths['2,0']
 assert.throws(()=>checkReviews(data),/different path/)
 await click('#positionReviews button:has-text("Fixture 2,1")')
 await p.waitForSelector('.positionReview')
 assert.equal(await p.getAttribute('.inspection .active','data-route'),paths['2,1'])
 await click('#close')
 await click('#modes [data-mode=lean]')
 await click('#reader [data-clause=branches]')
 await p.waitForSelector('#proof [data-branches]')
 await p.evaluate(id=>document.querySelector('#witness [data-witness="'+id+'"]').click(),'595')
 await p.waitForSelector('.where [data-locate="595"]')
 assert.match(await p.innerText('.where'),/Consequence · phase count/i)
 await click('#proof [data-branches]')
 await p.route('**/terms/596.gz',route=>route.fulfill({body:fs.readFileSync(__dirname+'/public/terms/595.gz')}))
 await click('#modal [data-position="2,1"]')
 await p.waitForSelector('.position:has-text("unavailable")')
 assert.equal(await p.locator('.positionReview').count(),0)
 assert.deepEqual(errors,[])
 await p.close()
 console.log(width,'phase circle, fourteen positions, implication directions, sign swap and stale packet passed')
}
async function run(){
 const {checkReviews}=await import('./check-guide-reviews.mjs')
 const b=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(b,width,checkReviews)}
 finally{await b.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
