const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const terms=require('./public/atlas.json')
const url='http://127.0.0.1:8766/#book=2&claim=61&mode=article'
async function check(browser,width){
 const page=await browser.newPage({viewport:{width,height:760}})
 page.setDefaultTimeout(6500)
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 const selector='.rotationGuide'
 const slider=page.locator(selector+' input')
 await page.route('**/terms/*.gz',r=>r.fulfill({status:404,body:''}))
 await page.goto(url)
 await page.click(selector+' > summary')
 assert.match(await page.innerText('.turns output'),/No positive-time/)
 await slider.press('Home')
 for(let m=-11;m<=12;m++){
  if(m!==-11)await slider.press('ArrowRight')
  assert.equal(await slider.inputValue(),String(m))
  const selected=await page.locator('.liftRow[data-minimum=true]').evaluateAll(rows=>rows.map(r=>Number(r.dataset.winding)))
  assert.deepEqual(selected,m===0?[]:m===12?[-1,0]:[0])
  assert.equal(await page.evaluate(()=>reader.scrollWidth-reader.clientWidth),0)
 }
 await page.click('.presets [value="0"]')
 assert.match(await page.innerText('[data-winding="0"].liftRow'),/Zero time/)
 await page.click('.presets [value="6"]')
 assert.match(await page.innerText('.turns output'),/π\/2/)
 await page.click('.presets [value="12"]')
 assert.match(await page.innerText('.turns output'),/Two minimizers/)
 await page.unroute('**/terms/*.gz')
 await page.click(selector+' .reasoning summary')
 await page.click('.rotationLinks summary')
 for(const id of [1203,1204,1480,1476,1475,1477]){
  const button=page.locator('[data-rotation="'+id+'"]')
  await button.evaluate(el=>el.scrollIntoView({block:'center'}))
  const before=await page.evaluate(()=>reader.scrollTop)
  await button.press('Enter')
  await page.waitForSelector('#finder .termTree .active[data-route="'+terms[id].path+'"]')
  if(id===1480)await page.reload()
  await page.click('#finder [data-caller]')
  await page.waitForSelector('main[data-mode=article] .rotationGuide[open]')
  await page.waitForFunction(key=>document.activeElement?.dataset.rotation===key,String(id))
  assert.equal(await slider.inputValue(),'12')
  assert.equal(await page.locator(selector+' .reasoning').evaluate(el=>el.open),true)
  assert.ok(Math.abs(before-await page.evaluate(()=>reader.scrollTop))<=1)
 }
 await page.route('**/read/2-61.html',async route=>{
  const response=await route.fetch()
  await route.fulfill({response,body:(await response.text())+' '})
 })
 await page.reload()
 await page.waitForSelector('#reader [role=alert]')
 assert.equal(await page.locator(selector).count(),0)
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'24 headings with missing Lean, six exact returns, reload and altered article passed')
}
;(async()=>{
 const {lifts}=await import('./public/rotation-guide.js')
 const output=require('node:child_process').execFileSync('lean',['+v4.33.1','--run','public/lean/RotationGrid.lean'],{cwd:__dirname,encoding:'utf8'})
 assert.ok(!output.includes('sorryAx'))
 const reference=output.trim().split('\n').filter(line=>line.startsWith('row '))
 assert.equal(reference.length,120)
 for(const invalid of [-12,13,1.5,NaN])assert.throws(()=>lifts(invalid))
 for(let m=-11;m<=12;m++){
  const angles=Array.from({length:201},(_,i)=>m+24*(i-100))
  const min=Math.min(...angles.map(Math.abs))
  for(const row of lifts(m)){
   const sample=[m,row.winding,row.angle,row.time,row.sign,row.minimizes].join(' ')
   assert.equal(reference[(m+11)*5+row.winding+2],'row '+sample)
   assert.equal(row.angle,angles[row.winding+100])
   assert.equal(row.minimizes,min>0&&row.time===min)
   if(row.time)assert.equal(-row.sign*row.time,row.angle)
  }
 }
 console.log('120 diagram rows match Lean')
 const browser=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(browser,width)}
 finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
