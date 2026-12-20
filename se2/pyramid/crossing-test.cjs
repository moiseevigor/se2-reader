const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const url='http://127.0.0.1:8766/#book=0&claim=2&id=154&mode=lean'
async function check(browser,width){
 const page=await browser.newPage({viewport:{width,height:815}})
 page.setDefaultTimeout(5000)
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 const wait=selector=>page.waitForSelector(selector)
 const click=selector=>page.locator(selector).first().click()
 const text=async()=>{if(width<=960)await click('button[data-panel=article]')}
 const fits=async()=>assert.deepEqual(await page.evaluate(()=>[document.documentElement.scrollWidth,reader.scrollWidth-reader.clientWidth]),[width,0])
 await page.goto(url)
 await click('#crossing summary')
 await fits()
 if(width===1280){
  const marks=await page.evaluate(()=>{
   const slider=document.getElementById('phase')
   return Array.from({length:201},(_,i)=>{
    slider.value=i
    slider.dispatchEvent(new Event('input'))
    const c=document.querySelector('#meeting circle')
    return [+c.getAttribute('cx'),+c.getAttribute('cy')]
   })
  })
  for(const [i,[p,h]] of marks.entries()){
   assert(0<=p&&p<=.5)
   assert(Math.abs(h*h-2*p)<1e-12)
   const t=p+i/100
   assert(Math.abs(h-Math.min(t,Math.abs(t-2)))<1e-12)
  }
  assert.deepEqual([marks[0][0],marks[50][0],marks[200][0]],[0,.5,0])
 }
 const phase=await page.inputValue('#phase')
 await click('#weak')
 assert.equal(await page.inputValue('#phase'),'0')
 assert.equal(await page.isDisabled('#phase'),true)
 assert.match(await page.innerText('#meetingText'),/Every p/)
 assert.equal(await page.getAttribute('#meeting path','d'),'M0 0L.25 .25')
 await fits()
 await click('#weak')
 assert.equal(await page.inputValue('#phase'),phase)
 const visiblePair=async()=>{
  for(const selector of ['.crossingContext mark','#finder .termTree .active']){
   const visible=await page.locator(selector).evaluate(el=>{
    const r=el.getClientRects()[0]
    return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
   })
   assert(visible,width+' hidden '+selector+' at '+page.url())
  }
 }
 const names=[['expansion','CrossingData.plus_mono','hs'],['existence','intermediate_value_Icc','hz'],['uniqueness','StrictMonoOn.injOn','hm']]
 for(const [key,name,binder] of names){
  await click('[data-clause='+key+']')
  await wait('.clauseGuide')
  assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('clause'),key)
  const actions=page.locator('.crossingSteps div').first().locator('[data-route]')
  for(let i=0;i<2;i++){
   await actions.nth(i).click()
   await wait('#finder .active')
   const active=await page.innerText('#finder .active')
   if(active.includes('Bound variable'))assert.equal(await page.innerText('#finder .binder'),'↖ '+binder)
   else assert(active.includes(name),active)
   const pair=page.locator('.crossingContext')
   const token=active.includes('Bound variable')?binder:name.split('.').at(-1)
   const other=token===binder?name.split('.').at(-1):binder
   assert.equal(await pair.locator('mark').innerText(),token)
   await visiblePair()
   const route=await page.getAttribute('#finder .active','data-route')
   await pair.locator('[data-route]').click()
   assert.equal(await pair.locator('mark').innerText(),other)
   await visiblePair()
   await pair.locator('[data-route]').click()
   assert.equal(await page.getAttribute('#finder .active','data-route'),route)
   if(i===1){
    await pair.getByText('Show sentence in Lemma 3.3').click()
    await wait('.selectedLink[data-clause='+key+']')
    assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('route'),route)
    if(width<=960)await click('button[data-panel=evidence]')
    await wait('.crossingContext')
   }
   await click('[data-view=read]')
   await wait('.crossingSteps')
  }
  await click('.verdict [data-locate]')
  await wait('.selectedLink[data-clause='+key+']')
  await fits()
 }
 await click('[data-clause=uniqueness]')
 await click('[data-test-crossing]')
 assert.equal(await page.isVisible('#phase'),true)
 await click('#modes [data-mode=article]')
 await click('[data-clause=existence]')
 await wait('#modal [data-open-clause=existence]')
 await click('#close')
 assert.equal(await page.isVisible('#evidence'),false)
 await page.route('**/read/0-2.html',async route=>{
  const response=await route.fetch()
  await route.fulfill({response,body:(await response.text())+' '})
 })
 await page.reload()
 await page.waitForSelector('#reader [data-retry-edition]')
 assert.equal(await page.locator('#crossing,[data-clause]').count(),0)
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'fold, counterexample, six Lean positions, article mode, return and stale edition passed')
}
;(async()=>{
 const b=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(b,width)}finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
