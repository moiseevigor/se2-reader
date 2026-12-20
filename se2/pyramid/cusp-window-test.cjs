const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url='http://127.0.0.1:8766/#book=2&claim=15&id=1551&mode=lean'
const branch='value'+'/body'.repeat(9)+'/arg/body/body'
const domain='type'+'/body'.repeat(9)+'/domain'
const uses=[branch+'/body/value/arg',branch+'/body/body/arg/body/body/value/arg']
async function check(browser,width){
 const page=await browser.newPage({viewport:{width,height:760}})
 page.setDefaultTimeout(6000)
 const errors=[]
 page.on('pageerror',err=>errors.push(err))
 await page.goto(url)
 await page.waitForSelector('.proofSteps',{state:'attached'})
 await page.evaluate(()=>document.querySelector('#reader').scrollTop=160)
 const top=()=>page.evaluate(()=>document.querySelector('#reader').scrollTop)
 const initial=await top()
 assert.ok(initial>0)
 if(width<=960)await page.click('button[data-panel=evidence]')
 const positions=page.locator('.proofSteps button')
 const paths=await positions.evaluateAll(nodes=>nodes.map(x=>x.dataset.route))
 assert.equal(paths.length,10)
 assert.equal(paths[0],domain)
 assert.equal(paths[2],branch)
 assert.deepEqual([paths[3],paths[5]],uses)
 for(const [i,path] of paths.entries()){
  await positions.nth(i).click()
  await page.waitForSelector('#finder .active[data-route="'+path+'"]')
  const back=page.locator('#finder button[data-back-step]')
  assert.equal(await back.getAttribute('data-back-step'),path)
  if(uses.includes(path)){
   assert.equal(await page.locator('#finder .termTree button.binder').first().getAttribute('data-route'),branch)
   assert.ok(await page.locator('#finder .inputTrace button[data-route="'+domain+'"]').count())
  }
  await back.click()
  await positions.nth(i).waitFor()
  assert.ok(await positions.nth(i).evaluate(el=>{
   const box=el.getBoundingClientRect(),panel=document.querySelector('#evidence').getBoundingClientRect()
   return document.activeElement===el&&box.top>=panel.top&&box.bottom<=panel.bottom
  }))
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
 }
 await page.click('#proof summary:has-text("Formal assumptions")')
 await page.selectOption('#statementInputs select','9')
 assert.match(await page.innerText('#statementInputs [role=status]'),/2 references in the pair branch/)
 await page.click('#statementInputs button:has-text("First reference")')
 await page.waitForSelector('#finder .active[data-route="'+uses[0]+'"]')
 await page.click('#finder .inputTrace button:has-text("Proof input")')
 await page.click('#finder button:has-text("Find uses of mem")')
 await page.click('button[aria-label="Next occurrence"]')
 await page.waitForSelector('#finder .active[data-route="'+uses[1]+'"]')
 if(width<=960)await page.click('button[data-panel=article]')
 assert.equal(await top(),initial)
 if(width<=960)await page.click('button[data-panel=evidence]')
 await page.reload()
 await page.waitForSelector('#finder .active[data-route="'+uses[1]+'"]')
 assert.equal(await page.getAttribute('#finder button[data-back-step]','data-back-step'),uses[1])
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'ten cusp round trips, binder references, scroll and reload passed')
}
async function run(){
 const browser=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(browser,width)}
 finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
