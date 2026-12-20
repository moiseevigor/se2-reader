const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url='http://127.0.0.1:8766/#book=2&claim=61&mode=lean&id='

async function check(browser,width){
 const page=await browser.newPage({viewport:{width,height:760}})
 page.setDefaultTimeout(6000)
 const errors=[]
 page.on('pageerror',err=>errors.push(err))
 for(const id of [1203,1472]){
  await page.goto(url+id)
  const guide=page.locator('.proofSteps')
  await guide.waitFor({state:'attached'})
  if(width<=960)await page.click('button[data-panel=article]')
  const top=()=>page.evaluate(()=>document.querySelector('#reader').scrollTop)
  await page.evaluate(()=>document.querySelector('#reader').scrollTop=160)
  const initial=await top()
  assert.ok(initial>0)
  if(width<=960)await page.click('button[data-panel=evidence]')
  const challenge=guide.locator('.endpointChallenge')
  assert.equal(await challenge.evaluate(el=>el.open),false)
  await challenge.locator('summary').click()
  const source=challenge.locator('a')
  await source.waitFor()
  assert.equal(await source.getAttribute('href'),'lean/EndpointChecks.lean')
  assert.equal(await source.innerText(),id===1203?'Read noDuration ↗':'Read noOrigin ↗')
  assert.match(await challenge.innerText(),id===1203?/singleton/:/zero velocity/)
  const buttons=guide.locator('button')
  const paths=await buttons.evaluateAll(nodes=>nodes.map(el=>el.dataset.route))
  assert.equal(new Set(paths).size,id===1203?7:8)
  const depth=id===1203?1:15
  const domain='type'+'/body'.repeat(depth)+'/domain'
  const value='value'+'/body'.repeat(id===1203?20:18)
  const use=value+(id===1203?'/fn/arg/arg/arg/arg/arg/arg':'/arg/fn/arg')
  assert.ok(paths.includes(domain)&&paths.includes(use))
  if(id===1472){
   for(const prefix of ['/fn/fn/fn/arg/body/body/arg/arg/arg','/fn/arg/body/body/arg/arg/arg','/arg/arg/arg/arg'])
    assert.ok(paths.includes(value+prefix+'/fn'.repeat(5)))
  }
  for(const [i,path] of paths.entries()){
   await buttons.nth(i).click()
   await page.waitForSelector('#finder .active[data-route="'+path+'"]')
   const back=page.locator('#finder button[data-back-step]')
   assert.equal(await back.getAttribute('data-back-step'),path)
   if(path===use)assert.ok(await page.locator('#finder .inputTrace button[data-route="'+domain+'"]').count())
   await back.click()
   await buttons.nth(i).waitFor()
   assert.equal(await challenge.evaluate(el=>el.open),true)
   assert.ok(await buttons.nth(i).evaluate(el=>{
    const box=el.getBoundingClientRect(),panel=document.querySelector('#evidence').getBoundingClientRect()
    return document.activeElement===el&&box.top>=panel.top&&box.bottom<=panel.bottom
   }))
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
  }
  if(width<=960)await page.click('button[data-panel=article]')
  assert.equal(await top(),initial)
 }
 await page.route('**/lean/EndpointChecks.lean',r=>r.fulfill({body:'changed'}))
 await page.reload()
 await page.getByText(/Counterexample source unavailable/).waitFor({state:'attached'})
 assert.equal(await page.locator('.endpointCheck a').count(),0)
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'15 round trips, statement links, scroll and altered proof source passed')
}
async function run(){
 const browser=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(browser,width)}
 finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
