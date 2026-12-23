const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const base='http://127.0.0.1:8766/'
async function check(browser,width){
 const p=await browser.newPage({viewport:{width,height:780}})
 p.setDefaultTimeout(6000)
 const errors=[]
 p.on('pageerror',err=>errors.push(err.message))
 let release
 const delayed=new Promise(resolve=>release=resolve)
 const other=await p.request.get(base+'terms/594.gz')
 assert.ok(other.ok())
 await p.route('**/terms/591.gz',async route=>{
  await delayed
  await route.fulfill({response:other})
 },{times:1})
 await p.goto(base+'#book=0&claim=3&id=591&mode=lean&phrase=591,594&clause=root',{waitUntil:'domcontentloaded'})
 if(width<=960)await p.click('button[data-panel=evidence]')
 await p.waitForSelector('#referenceStatus')
 assert.match(await p.textContent('#referenceStatus'),/Checking/)
 assert.doesNotMatch(await p.textContent('.verdict'),/replayed|matched/)
 await p.click('.verdict [data-review]')
 assert.match(await p.textContent('#reviewReference'),/Checking/)
 release()
 await p.waitForSelector('#reviewReference:has-text("could not be checked")')
 await p.keyboard.press('Escape')
 assert.match(await p.textContent('#proof'),/hash mismatch/)
 assert.equal(await p.locator('#proof[data-ready]').count(),0)
 const top=await p.evaluate(()=>reader.scrollTop)
 await p.click('[data-retry-reference]')
 await p.waitForSelector('#proof[data-ready]')
 assert.match(await p.textContent('#referenceStatus'),/matched to the archive/)
 assert.equal(await p.evaluate(()=>reader.scrollTop),top)
 assert.equal(await p.getAttribute('#witness','data-id'),'591')
 // Simulate a transport that ignores cancellation to exercise the sequence guard.
 await p.evaluate(()=>{
  const original=window.fetch
  window.fetch=(url,options)=>original(url,String(url).endsWith('/594.gz')?{}:options)
 })
 let finish,started
 const pending=new Promise(resolve=>finish=resolve)
 const requested=new Promise(resolve=>started=resolve)
 await p.route('**/terms/594.gz',async route=>{
  started()
  await pending
  await route.fulfill({status:404})
 },{times:1})
 await p.evaluate(id=>document.querySelector('#witness [data-witness="'+id+'"]').click(),'594')
 await requested
 assert.match(await p.textContent('#referenceStatus'),/Checking/)
 await p.evaluate(id=>document.querySelector('#witness [data-witness="'+id+'"]').click(),'591')
 await p.waitForSelector('#proof[data-ready]')
 const response=p.waitForResponse(r=>r.url().endsWith('/594.gz'))
 finish()
 await response
 await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
 assert.match(await p.textContent('#referenceStatus'),/matched/)
 assert.equal(await p.getAttribute('#witness','data-id'),'591')
 if(width<=960){
  for(const id of ['590','591']){
   await p.evaluate(id=>document.querySelector('#witness [data-witness="'+id+'"]').click(),id)
   await p.waitForSelector('.where [data-locate="'+id+'"]')
   await p.waitForSelector('#proof[data-ready]')
   assert.equal(await p.getAttribute('main','data-panel'),'evidence')
   assert.equal(await p.evaluate(()=>reader.scrollTop),top)
   assert.equal(new URLSearchParams(new URL(p.url()).hash.slice(1)).get('clause')||'', '')
  }
  await p.click('.where [data-locate]')
  await p.waitForSelector('main[data-panel=article] #reader')
 }
 assert.deepEqual(errors,[])
 await p.close()
 console.log(width,'pending, substituted packet, retry and late failure passed')
}
async function run(){
 const browser=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(browser,width)}
 finally{await browser.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
