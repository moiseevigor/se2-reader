const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const start='http://127.0.0.1:8766/#book=0&claim=3&id=590&mode=article'
const names=['JacobiFull.firstBracket_iff','JacobiFull.firstRoot_spec','JacobiFull.firstRoot_eq_iff',
 'isClosed_le','isClosed_le','isClosed_eq','isClosedMap_fst_of_compactSpace','div_mul_cancel₀',
 'JacobiConcrete.FirstRoot.continuous_scaled','JacobiConcrete.hasDerivAt_K','Topology.IsQuotientMap.continuous_iff']
async function check(browser,width){
 const p=await browser.newPage({viewport:{width,height:820}})
 p.setDefaultTimeout(8500)
 const errors=[]
 p.on('pageerror',err=>errors.push(err.message))
 await p.goto(start)
 await p.click('#reader [data-continuity]')
 const positions=p.locator('#continuity [data-position]')
 assert.equal(await positions.count(),names.length)
 const routes=new Set()
 for(const [i,name] of names.entries()){
  await positions.nth(i).click()
  await p.waitForSelector('.inspection')
  assert.equal(await p.locator('.inspection .branch b').first().textContent(),name)
  const path=await p.locator('.inspection details code').first().textContent()
  assert(!routes.has(path))
  routes.add(path)
  assert.equal(await p.locator('#modal').evaluate(x=>x.scrollWidth-x.clientWidth),0)
  await p.click('.inspection > button')
  await p.click('.inspection .switch button:last-child')
  assert.equal(await p.locator('.inspection details code').first().textContent(),path)
  await p.click('.position > button')
  assert.equal(await positions.nth(i).evaluate(b=>b===document.activeElement),true)
 }
 for(const answer of ['yes','no']){
  await p.click('[data-response="'+answer+'"]')
  assert.match(await p.innerText('#continuity [role=status]'),answer==='no'?/Correct/:/unbounded/)
 }
 await p.click('#close')
 assert(await p.locator('#reader [data-continuity]').evaluate(b=>b===document.activeElement))
 await p.click('[data-clause=continuity]')
 await p.click("#modal [data-open-clause=continuity]")
 await p.click('#proof [data-continuity]')
 await p.route('**/terms/continuous-scaled.gz',route=>route.fulfill({path:__dirname+'/public/terms/590.gz'}))
 await p.click('#modal [data-position="3,0"]')
 await p.waitForSelector('.position:has-text("unavailable")')
 assert.equal(await p.locator('.inspection').count(),0)
 await p.click('#modal [data-position="4,0"]')
 await p.waitForSelector('.inspection')
 await p.keyboard.press('Escape')
 assert(await p.locator('#proof [data-continuity]').evaluate(b=>b===document.activeElement))
 assert.deepEqual(errors,[])
 await p.close()
 console.log(width,'11 distinct references, parent and return, negative example and swapped packet passed')
}
async function run(){
 const browser=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(browser,width)}finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
