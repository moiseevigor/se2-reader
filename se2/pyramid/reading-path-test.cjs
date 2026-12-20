const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url='http://127.0.0.1:8766/#book=0&claim=3&id=589&phrase=589&clause=cut&mode='
async function exercise(browser,width){
 const page=await browser.newPage({viewport:{width,height:780}})
 const errors=[]
 page.setDefaultTimeout(5000)
 page.on('pageerror',err=>errors.push(err.message))
 const claim=j=>page.waitForSelector('#reader[data-key="0-'+j+'"] .strategy')
 const back=async j=>{await page.click('[data-caller]');await claim(j)}
 const top=()=>page.evaluate(()=>document.querySelector('#reader').scrollTop)
 const text=async()=>{if(width<=960)await page.click('button[data-panel=article]')}
 const evidence=async()=>{if(width<=960)await page.click('button[data-panel=evidence]')}
 const last=page.locator('.prose a[data-pick="0,0"]').last()
 await page.goto(url+'article')
 await claim(3)
 const guide=page.locator('.foldPath')
 const keys=['0,3','1,0','1,1','1,2','1,3','1,4']
 const arrival=async i=>{
  await page.waitForSelector('#reader[data-key="'+keys[i].replace(',','-')+'"] .foldPath')
  assert.match(await guide.locator('summary').first().innerText(),new RegExp((i+1)+' of 6'))
  assert.equal(await page.isVisible('#evidence'),false)
 }
 await arrival(0)
 assert.equal(await guide.evaluate(el=>getComputedStyle(el).fontSize),'16px')
 if(width===1280){
  const checks=await page.evaluate(async()=>{
   const {foldGuide}=await import('./fold-path.js')
   const books=await fetch('books.json').then(r=>r.json())
   const fragment=await fetch('read/1-4.html').then(r=>r.text())
   const lines=(await fetch(books[1].file).then(r=>r.text())).split('\n')
   const changed=structuredClone(books)
   changed[1].claims[0].id='other'
   return Promise.all([foldGuide(1,4,fragment+' ',lines,books),
    foldGuide(1,4,fragment,[...lines,''],books),foldGuide(1,4,fragment,lines,changed)])
  })
  assert.deepEqual(checks,['','',''])
 }
 for(let i=1;i<keys.length;i++){
  await guide.locator('summary').first().click()
  assert.equal(await guide.locator('[data-fold]').count(),5)
  assert(await guide.evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  await page.click('[data-fold="'+keys[i]+'"]')
  await arrival(i)
 }
 await page.reload()
 await arrival(5)
 await guide.locator('summary').first().click()
 assert.match(await guide.locator('li').last().innerText(),/normal form remains open/)
 await guide.locator('details summary').click()
 assert.match(await guide.locator('details').innerText(),/2 and 0/)
 for(let i=4;i>=0;i--){
  await page.click('[data-caller]')
  await arrival(i)
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.fold),keys[i+1])
  assert(await page.evaluate(()=>{
   const link=document.activeElement.getBoundingClientRect(),box=document.querySelector('#reader').getBoundingClientRect()
   return link.top>=box.top-1&&link.bottom<=box.bottom+1
  }))
 }
 await guide.locator('summary').first().click()
 await page.click('.strategy')
 assert.equal(await page.locator('#modal [data-detour]').count(),3)
 assert.match(await page.innerText('#modal'),/Sachkov/)
 await page.click('[data-detour="1"]')
 await claim(1)
 assert.equal(await page.isVisible('#evidence'),false)
 await last.click()
 await claim(0)
 await page.reload()
 await claim(0)
 assert.match(await page.innerText('#returnPath'),/3.2/)
 await back(1)
 assert.equal(await last.evaluate(el=>document.activeElement===el),true)
 await back(3)
 assert.equal(await page.isVisible('#returnPath'),false)
 assert.equal(await page.isVisible('.strategy:focus'),true)
 if(width===1280){
  const anchors=page.locator('.prose a[data-pick]')
  const lines=[499,500,504,506,509,518]
  assert.equal(await anchors.count(),lines.length)
  for(const [i,line] of lines.entries()){
   await anchors.nth(i).click()
   await page.waitForSelector('#callerUse:has-text("line '+line+'")')
   await back(3)
   assert(await anchors.nth(i).evaluate(el=>document.activeElement===el))
  }
 }
 await page.click('#modes [data-mode=lean]')
 await evidence()
 await page.click('.cutSteps [data-route]')
 await page.waitForSelector('#finder .active')
 const route=await page.getAttribute('#finder .active','data-route')
 await text()
 await last.evaluate(el=>el.scrollIntoView({block:'center'}))
 const before=await top()
 await last.click()
 await claim(0)
 assert.match(await page.innerText('#callerUse'),/subsequential limit/)
 await evidence()
 await page.click('[data-view=tree]')
 await page.waitForSelector('#finder .active')
 await text()
 await back(3)
 assert.equal(await last.evaluate(el=>document.activeElement===el),true)
 assert(Math.abs(await top()-before)<=2)
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
 assert.equal(await page.isVisible('[data-clause=cut].selectedLink'),true)
 await evidence()
 await page.waitForSelector('#finder .active[data-route="'+route+'"]')
 await text()
 await last.click()
 await claim(0)
 await page.goBack()
 await claim(3)
 assert.equal(await last.evaluate(el=>document.activeElement===el),true)
 await page.goForward()
 await claim(0)
 await page.setViewportSize({width:width===320?1280:320,height:680})
 await back(3)
 assert(await last.evaluate(el=>{
  const r=el.getBoundingClientRect(),reader=document.querySelector('#reader').getBoundingClientRect()
  return r.top>=reader.top&&r.bottom<=reader.bottom
 }))
 assert.deepEqual(errors,[])
 console.log(width,'cross-paper fold path, nested citations, reload, exact return, Lean route, history and resize passed')
 await page.close()
}
;(async()=>{
 const b=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await exercise(b,width)}finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
