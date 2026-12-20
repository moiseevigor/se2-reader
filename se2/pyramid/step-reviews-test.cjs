const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const targets=require('./public/guide-index.json')
async function run(browser,width,checkReviews){
 const page=await browser.newPage({viewport:{width,height:760}})
 page.setDefaultTimeout(6000)
 const errors=[]
 page.on('pageerror',err=>errors.push(err))
 await page.goto('http://127.0.0.1:8766/#book=0&claim=3&mode=article')
 await page.click('#search')
 await page.fill('#query','twice membership')
 await page.getByText('Show 3 matching guide steps →').click()
 const matches=page.locator('.guideMatch')
 assert.equal(await matches.count(),3)
 assert.equal(await page.locator('.guideShortcut').isVisible(),false)
 for(const [key,status] of [['cusp/3','Disputed'],['cusp/5','Partial support'],['origin/5','Uncertain'],['duration/3','Supports this step'],
  ['kernel/0','Disputed'],['kernel/3','Uncertain'],['kernel/18','Supports this step'],['kernel/19','Partial support'],['kernel/20','Uncertain'],
  ['kernelLine/2','Partial support'],['kernelLine/4','Supports this step'],['kernelLine/5','Disputed'],['kernelRank/0','Uncertain']]){
  if(key.startsWith('origin'))await page.fill('#query','offset initial')
  if(key.startsWith('duration'))await page.fill('#query','positive duration')
  if(key.startsWith('kernel'))await page.fill('#query',key.startsWith('kernel/')?'kernel pairings':'kernel line')
  const target=targets.find(t=>t.guide+'/'+t.position===key)
  const result=page.locator('.guideMatch[data-key="'+key+'"]')
  assert.match(await result.innerText(),/No local reviews/)
  await result.click()
  const form=page.locator('#finder .positionReview')
  await form.waitFor()
  assert.equal(await page.getAttribute('#finder .termTree .active','data-route'),target.path)
  await form.locator('summary').first().click()
  await form.locator('input').fill('Synthetic '+key)
  await form.locator('select').selectOption(status)
  await form.locator('textarea').fill('Synthetic test of '+key)
  await form.locator('form button').click()
  assert.match(await form.locator('[role=status]').innerText(),/saved/)
  await page.click('#finder button[data-back-step]')
  const root=key.startsWith('kernel/')?'.kernelCalls':'.proofSteps'
  const mark=page.locator(root+' button[data-route="'+target.path+'"] .useVerdict')
  assert.ok((await mark.innerText()).includes(status))
  await page.click('#search')
  await result.waitFor()
  assert.ok((await result.innerText()).includes(status))
 }
 await page.click('#close')
 await page.click('#review')
 await page.click('#positionReviews summary')
 const event=page.waitForEvent('download')
 await page.click('#exportPositions')
 const data=JSON.parse(fs.readFileSync(await (await event).path()))
 assert.deepEqual(checkReviews(data),{records:13,positions:13,positionsWithDifferentVerdicts:0})
 for(const [i,note] of data.reviews.entries()){
  if(i){
   await page.click('#review')
   await page.click('#positionReviews summary')
  }
  await page.locator('#positionReviews .termRow').filter({hasText:note.reviewer}).click()
  await page.waitForSelector('#finder .positionReview[open]')
  assert.equal(await page.getAttribute('#finder .termTree .active','data-route'),note.target.path)
  const saved=page.locator('#finder .positionReview blockquote')
  assert.equal(await saved.count(),1)
  assert.ok((await saved.innerText()).includes(note.reason))
  assert.equal(await page.locator('#content').evaluate(el=>el.scrollWidth-el.clientWidth),0)
 }
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'proof search shortcut, thirteen separate judgments, export and reopen passed')
}
;(async()=>{
 const {checkReviews}=await import('./check-guide-reviews.mjs')
 const browser=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await run(browser,width,checkReviews)}
 finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
