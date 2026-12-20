const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')
const base='http://127.0.0.1:8766/#book=0&claim=3&id=596&mode=lean&view=tree'

async function audit(p){
 const targets=await p.evaluate(async()=>{
  const {guideLinks}=await import('./guide-links.js')
  const {fetchTerm}=await import('./term.js')
  const {checkedSource}=await import('./editions.js')
  const books=await fetch('books.json').then(r=>r.json())
  const terms=await fetch('atlas.json').then(r=>r.json())
  const targets=[]
  for(const id of [590,591,592,593,594,595,596,598,739,1125,717,716,718,673]){
   const term=terms[id]
   const z=await fetchTerm(id,term)
   const book=books[id<600?0:1]
   const lines=id<600?undefined:await checkedSource(book)
   const links=guideLinks(z,term,id,book,lines)
   if(guideLinks(z,{...term,sha:'changed'},id,book,lines).size)throw Error('Stale packet')
   for(const [path,items] of links)for(const item of items){
    if(item.path!==path||item.declaration!==term.name)throw Error('Different target')
    targets.push(item)
   }
  }
  return targets
 })
 const {checkReviews}=await import('./check-guide-reviews.mjs')
 const reviews=targets.map(target=>({
  id:randomUUID(),date:new Date().toISOString(),target,status:'Uncertain',reason:'Synthetic',reviewer:'Fixture'
 }))
 assert.equal(checkReviews({schema:'atlas-se2-position-v1',reviews}).positions,39)
 const fold=targets.filter(t=>t.guide==='foldSign')
 const interior=fold.find(t=>t.position==='2,0')
 interior.path=fold.find(t=>t.position==='2,1').path
 assert.throws(()=>checkReviews({schema:'atlas-se2-position-v1',reviews}),/different path/)
 assert.equal(targets.length,39)
 assert.equal(new Set(targets.map(t=>t.guide+'/'+t.position)).size,39)
}
async function check(browser,width){
 const p=await browser.newPage({viewport:{width,height:820}})
 p.setDefaultTimeout(7500)
 const errors=[]
 p.on('pageerror',err=>errors.push(err.message))
 p.on('requestfailed',r=>console.error(r.url(),r.failure()))
 const click=s=>p.locator(s).first().click()
 const wait=s=>p.waitForSelector(s)
 const guide='.guideLinks'
 const open=()=>click(guide+' button')
 const path=()=>p.getAttribute('#finder .termTree .active','data-route')
 await p.goto(base)
 await wait('#reader [data-clause=branches]')
 if(width===1280)await audit(p)
 if(width<=960)await click('button[data-panel=evidence]')
 await wait(guide)
 await p.fill('.lookup input','first_branch_inverse')
 await click('.lookup button')
 assert.match(await p.innerText(guide),/Root → one of two signs/)
 await click('[aria-label="Next occurrence"]')
 assert.match(await p.innerText(guide),/Positive branch/)
 const positive=await path()
 await click('[aria-label="Next occurrence"]')
 const negative=await path()
 assert.notEqual(negative,positive)
 assert.match(await p.innerText(guide),/Negative branch/)
 await open()
 await wait('.positionReview')
 assert.equal(await p.getAttribute('.inspection .active','data-route'),negative)
 assert.match(await p.evaluate(()=>document.activeElement.textContent),/Reverse/)
 await click('.positionReview > summary')
 for(const status of ['Supports this step','Disputed']){
  await p.fill('.positionReview [name=reviewer]','Fixture')
  await p.selectOption('.positionReview select',status)
  await p.fill('.positionReview textarea','Synthetic reverse review')
  await click('.positionReview form button')
 }
 await click('#close')
 assert.match(await p.innerText(guide),/2 local reviews · Verdicts differ/)
 await click('[aria-label="Previous occurrence"]')
 assert.equal(await path(),positive)
 assert.match(await p.innerText(guide),/No local reviews/)
 await click('[aria-label="Next occurrence"]')
 await open()
 await wait('.positionReview')
 await click('.passage')
 await wait('#reader [data-clause=branches].selectedLink')
 if(width<=960)await click('button[data-panel=evidence]')
 await wait(guide)
 assert.equal(await path(),negative)
 assert.match(await p.innerText(guide),/Verdicts differ/)
 await p.reload()
 await wait(guide)
 assert.match(await p.innerText(guide),/Verdicts differ/)
 await click('#finder .switch [data-route=value]')
 assert.match(await p.innerText(guide),/No guide annotation/)
 assert.equal(await p.locator(guide+' button').count(),0)
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width)
 await p.goto('http://127.0.0.1:8766/#book=1&claim=3&id=1125&mode=lean&view=tree')
 await p.waitForSelector('#finder .termTree .active',{state:'attached'})
 if(width<=960)await click('button[data-panel=evidence]')
 await p.fill('.lookup input','open_and_edge_Q_positive')
 await click('.lookup button')
 await wait('.guideLinks button')
 const sign=await path()
 await open()
 await wait('#foldSign .positionReview')
 assert.equal(await p.getAttribute('.inspection .active','data-route'),sign)
 await click('.passage')
 await wait('#reader[data-key="1-4"]')
 await click('#returnPath button')
 await wait('#reader[data-key="1-3"]')
 if(width<=960)await click('button[data-panel=evidence]')
 await wait('.guideLinks button')
 assert.equal(await path(),sign)
 assert.deepEqual(errors,[])
 await p.close()
 console.log(width,'three occurrences, local disagreement, clause return, reload and unlinked position passed')
}
async function run(){
 const b=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(b,width)}
 finally{await b.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1})
