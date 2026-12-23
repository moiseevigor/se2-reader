const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base='http://127.0.0.1:8766/#book=0&mode=lean&claim='
const links=[
 [591,'root time'],[594,'root branches'],[597,'phase'],[590,'continuity'],
 [595,'branches'],[596,'branches'],[592,'extrema'],[598,'extrema'],[593,'extrema'],
 [589,'cut'],[154,'expansion existence uniqueness'],[746,'uniqueness']
]
async function check(browser,width){
 const page=await browser.newPage({viewport:{width,height:780}})
 page.setDefaultTimeout(6000)
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 const evidence=async()=>{
  if(width<=960)await page.click('#panels [data-panel=evidence]')
  await page.waitForSelector('#proof[data-ready]')
 }
 const open=async()=>{
  await evidence()
  if(!await page.locator('.where [data-passages]').count())return false      // one passage: the button leads straight to it
  await page.click('.where [data-passages]')
  await page.waitForSelector('#linkedPassages')
  assert(await page.evaluate(()=>modal.scrollWidth<=modal.clientWidth&&
   [...modal.querySelectorAll('.passageQuote')].every(q=>q.offsetHeight<240&&q.scrollWidth<=q.clientWidth+1)))
 }
 const choose=async key=>{
  await page.click('[data-passage-key="'+key+'"]')
  await page.waitForSelector('#reader .selectedLink[data-clause="'+key+'"]')
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.clause),key)
  assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('clause'),key)
 }
 const save=async(status,reason)=>{
  await evidence()
  await page.click('.verdict [data-review]')
  await page.fill('[name=reviewer]','Fixture')
  await page.selectOption('[name=status]',status)
  await page.fill('textarea',reason)
  await page.click('#form button')
  await page.waitForSelector('#proof[data-ready]')
 }
 const rows=page.locator('#linkedPassages [data-passage-key]')
 for(const [id,keys] of links){
  await page.goto(base+([154,746].includes(id)?2:3)+'&id='+id)
  await page.waitForSelector('.where [data-locate="'+id+'"]',{state:'attached'})
  for(const key of keys.split(' ')){
   if(await open()===false)assert.equal(keys.split(' ').length,1)
   else assert.deepEqual(await rows.evaluateAll(nodes=>nodes.map(x=>x.dataset.passageKey)),keys.split(' '))
   await choose(key)
   assert.equal(await page.getAttribute('#witness','data-id'),String(id))
  }
 }
 await page.goto(base+'3&id=591&view=tree&route=type/body/body/body/body')
 await page.waitForSelector('#finder .termTree .active')
 await open()
 assert.match(await page.innerText('#linkedPassages small'),/Least time/)
 await choose('root')
 await save('Disputed','<b>check uniqueness</b>')
 await save('Partial correspondence','Stationary times')
 await open()
 assert.match(await rows.first().innerText(),/Verdicts differ/)
 assert.match(await rows.last().innerText(),/Unreviewed/)
 await page.click('#linkedPassages summary')
 assert.match(await page.innerText('#linkedPassages details'),/<b>check uniqueness<\/b>/)
 await choose('time')
 await evidence()
 assert.equal(await page.getAttribute('#finder .termTree .active','data-route'),'type/body/body/body/body')
 await open()
 assert.equal(await rows.last().getAttribute('aria-current'),'true')
 assert.match(await page.locator('.passageChoice').first().innerText(),/CURRENT LEAN POSITION/i)
 await page.click('#close')
 await page.goto(base+'2&id=154')
 await page.waitForSelector('.crossingSteps',{state:'attached'})
 await evidence()
 await page.locator('.crossingSteps [data-route]').first().click()
 await page.waitForSelector('.crossingContext')
 await open()
 assert.equal(await page.locator('#linkedPassages small').count(),1)
 assert.match(await page.innerText('#linkedPassages small'),/Strict expansion/)
 await page.click('#close')
 await page.route('**/read/0-2.html',async route=>{
  const response=await route.fetch()
  await route.fulfill({response,body:(await response.text())+' '})
 })
 await page.reload()
 await page.waitForSelector('#reader [data-retry-edition]',{state:'attached'})
 assert.equal(await page.locator('[data-passages]').count(),0)
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'16 links, scoped verdicts, position retention and stale edition passed')
}
;(async()=>{
 const b=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(b,width)}
 finally{await b.close()}
})()
