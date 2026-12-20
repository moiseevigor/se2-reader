const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const base='http://127.0.0.1:8766/#book=1&claim=2&id=155&mode='
const symbols=['paper_kernel_time','paper_heading_columns','signed_first_sheet','paper_fixed_time_kernel_iff','finrank_range_add_finrank_ker']
async function sharedLink(browser,width,url){
 const page=await browser.newPage({viewport:{width,height:780}})
 page.setDefaultTimeout(7500)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url)
 const box=page.locator('#finder .inputTrace').filter({has:page.locator('.positionReview')})
 await box.waitFor()
 assert.match(await box.innerText(),/A = E = 0/)
 assert.equal(await page.locator('#finder [data-caller]').count(),0)
 const targets=require('./public/guide-index.json').filter(t=>t.guide==='kernelLine')
 for(const i of [4,5,2]){
  const t=targets[i]
  await box.locator('button[data-route="'+t.path+'"]').click()
  assert.equal(await page.getAttribute('#finder .termTree .active','data-route'),t.path)
  assert((await box.innerText()).includes(t.explanation.split('. ')[0]))
  const review=box.locator('.positionReview')
  assert.equal(await review.locator('code').textContent(),t.excerpt)
  assert.match(await review.innerText(),/No local reviews/)
  if(t.binder)assert.equal(await page.getAttribute('#finder .termTree .binder','data-route'),t.binder)
 }
 await box.locator('[data-show-rank]').click()
 await page.waitForSelector('.rankGuide[open] [data-rank-step="2"]:focus')
 assert.deepEqual(errors,[])
 await page.close()
}
async function check(browser,width,mode){
 const page=await browser.newPage({viewport:{width,height:780}})
 page.setDefaultTimeout(7500)
 const errors=[],requests=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>{if(r.url().includes('/terms/'))requests.push(r.url())})
 await page.goto(base+mode)
 const guide=page.locator('.rankGuide')
 await guide.locator('summary').click()
 const select=guide.locator('select')
 for(const [i,[a,b,c,d]] of [[2,1,4,2],[2,1,1,0],[0,0,2,1],[0,0,0,0]].entries()){
  await select.selectOption(String(i))
  const rows=[[a,b],[c,d]].filter(([x,y])=>x||y)
  const lines=await guide.locator('line').evaluateAll(lines=>lines.map(l=>['x1','y1','x2','y2'].map(k=>Number(l.getAttribute(k)))))
  assert.equal(lines.length,rows.length)
  for(const [j,[x,y,u,v]] of lines.entries()){
   const [r,s]=rows[j]
   assert.equal(r*x-s*y,0)
   assert(x===-u&&y===-v&&(u||v))
  }
  const point=a*d!==b*c
  assert.equal(await guide.locator('output strong').innerText(),point?'Only the origin':rows.length?'A line':'The whole plane')
  assert.equal(await guide.locator('svg circle').count(),Number(point))
  assert.equal(await guide.locator('svg rect').count(),Number(!rows.length))
  assert(await page.locator('#reader').evaluate(r=>r.scrollWidth<=r.clientWidth))
 }
 if(mode==='article')assert.deepEqual(requests,[])
 const altered=await page.evaluate(async()=>{
  const {rankGuide}=await import('./kernel-rank.js')
  const [books,terms]=await Promise.all(['books','atlas'].map(name=>fetch(name+'.json').then(r=>r.json())))
  terms[580].sha='changed'
  const root=rankGuide(books[1].claims[2],terms)
  return [root.querySelectorAll('button').length,root.querySelectorAll('option').length]
 })
 assert.deepEqual(altered,[0,4])
 for(const [i,name] of symbols.entries()){
  const selector='[data-rank-step="'+i+'"]'
  await guide.locator(selector).click()
  const back=page.locator('#finder [data-caller]')
  await back.waitFor()
  if(i===2)await sharedLink(browser,width,page.url())
  if(i===3)await page.reload()
  await back.waitFor()
  assert((await page.innerText('#finder .active')).includes(name))
  const hash=new URLSearchParams(new URL(page.url()).hash.slice(1))
  assert.equal(hash.get('mode'),mode==='article'?'lean':mode)
  assert.equal(hash.get('id'),i===4?'581':'580')
  assert.equal(hash.get('route'),await page.getAttribute('#finder .active','data-route'))
  await back.click()
  await page.waitForSelector('main[data-mode="'+mode+'"] .rankGuide[open] '+selector+':focus')
  assert.equal(await select.inputValue(),'3')
  assert.equal(await guide.locator('output strong').innerText(),'The whole plane')
 }
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,mode,'four intersections, five exact references, return and edition checks passed')
}
;(async()=>{
 const b=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const [width,mode] of [[1280,'article'],[390,'article'],[320,'article'],[1480,'geometry']])await check(b,width,mode)}
 finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
