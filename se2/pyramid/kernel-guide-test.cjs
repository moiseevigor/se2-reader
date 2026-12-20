const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const base='http://127.0.0.1:8766/#book=1&claim=2&id=155&mode=article'
async function check(browser,width){
 const page=await browser.newPage({viewport:{width,height:780}})
 page.setDefaultTimeout(5500)
 const errors=[],requests=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(r.url().includes('/terms/'))requests.push(r.url())})
 await page.goto(base)
 const guide=page.locator('.kernelGuide')
 await guide.locator('summary').click()
 const select=guide.locator('select')
 for(const [i,coeff] of ['001','002','101','011','000'].entries()){
  await select.selectOption(String(i))
  const eq=await guide.locator('strong').innerText()
  assert.equal(eq,coeff[0]+'a + '+coeff[1]+'b + '+coeff[2]+'t = 0')
  const reason=await guide.locator('output span').innerText()
  if(i<2)assert.match(reason,/t = 0/)
  else{
   const [a,b,t]=reason.match(/−?\d+/g).map(n=>Number(n.replace('−','-')))
   assert.equal(a*coeff[0]+b*coeff[1]+t*coeff[2],0)
   assert.notEqual(t,0)
  }
  assert(await page.locator('#reader').evaluate(r=>r.scrollWidth<=r.clientWidth))
 }
 assert.deepEqual(requests,[])
 for(const call of [7,1]){
  const button=guide.locator('[data-kernel="'+call+'"]')
  await button.click()
  const box=page.locator('#finder .kernelCall')
  assert.match(await box.innerText(),new RegExp('Call '+call+' of 7 · constant','i'))
  assert.match(await box.innerText(),call===7?/hk/:/Eq.trans/)
  if(call===7)await page.reload()
  await box.locator('[data-caller]').click()
  await page.waitForSelector('main[data-mode=article] .kernelGuide[open]')
  assert.equal(await select.inputValue(),'4')
  await page.waitForSelector('[data-kernel="'+call+'"]:focus')
 }
 const mismatches=await page.evaluate(async()=>{
  const {kernelGuide}=await import('./kernel-guide.js')
  const [books,terms,fragment]=await Promise.all([fetch('books.json').then(r=>r.json()),fetch('atlas.json').then(r=>r.json()),fetch('read/1-2.html').then(r=>r.text())])
  const book=books[1],claim=book.claims[2]
  const wrong=await kernelGuide(book,claim,fragment,{...terms[155],path:'value'})
  return [!!await kernelGuide(book,claim,fragment+' ',terms[155]),!!wrong.querySelector('button')]
 })
 assert.deepEqual(mismatches,[false,false])
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'five scalar cases, calls 7 and 1, reload, focus and selection passed')
}
;(async()=>{
 const b=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(b,width)}
 finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
