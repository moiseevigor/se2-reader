const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const targets=require('./public/guide-index.json').filter(t=>t.guide==='pair')
async function run(browser,width){
 const page=await browser.newPage({viewport:{width,height:800}})
 const errors=[],requests=[]
 page.setDefaultTimeout(6000)
 page.on('pageerror',err=>errors.push(err.message))
 page.on('request',req=>{if(req.url().includes('/terms/'))requests.push(req.url())})
 await page.goto('http://127.0.0.1:8766/#book=1&claim=31&mode=article')
 await page.click('.incidence > summary')
 await page.getByText('Why does finding two crossings leave a gap?').click()
 assert.deepEqual(requests,[])
 await page.click('[data-pair]')
 const buttons=page.locator('.proofSteps button')
 await buttons.first().waitFor()
 assert.equal(await buttons.count(),8)
 for(const i of [0,1,3,5,7]){
  await buttons.nth(i).click()
  await page.waitForSelector('#finder .positionReview')
  assert.equal(await page.getAttribute('#finder .termTree .active','data-route'),targets[i].path)
  assert.equal(await page.locator('#content').evaluate(el=>el.scrollWidth-el.clientWidth),0)
  await page.click('#finder [data-back-step]')
  await page.waitForSelector('.proofSteps button:focus')
  assert.equal(await page.getAttribute('.proofSteps button:focus','data-route'),targets[i].path)
 }
 await page.reload()
 await page.click('#proof [data-caller]')
 await page.waitForSelector('main[data-mode=article] [data-pair]:focus')
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'article, boundary lemma, minimum test, three applications and return passed')
}
;(async()=>{
 const browser=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await run(browser,width)}
 finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
