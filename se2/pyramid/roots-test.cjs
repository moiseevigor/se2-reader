const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const start='http://127.0.0.1:8766/#book=0&claim=3&id=591&mode=article'
const packet=name=>JSON.parse(require('node:zlib').gunzipSync(
 require('node:fs').readFileSync(__dirname+'/public/terms/'+name+'.gz')))
const bundle=packet('first-roots')
const fields={5:['fn','arg'],6:['domain','body'],7:['domain','body'],8:['type','value','body'],10:['expr'],11:['expr']}
function checkUse(z,path){
 const [side,...steps]=path.split('/')
 assert.equal(side,'value')
 let n=z.value
 const ancestors=[]
 for(const step of steps){
  ancestors.push(n)
  n=z.children[n][fields[z.kind[n]].indexOf(step)]
 }
 assert.equal(z.kind[n],4)
 const head=i=>{
  while(z.kind[i]===5)i=z.children[i][0]
  return z.payloads[i].name
 }
 return {name:head(n),calls:ancestors.map(head)}
}
async function compareRoutes(p){
 const panel=p.locator('.bracketRoutes')
 const open=()=>panel.locator('summary').first().click()
 const buttons=panel.locator('.positions button')
 await p.route('**/terms/bracket-routes.gz',r=>r.fulfill({path:__dirname+'/public/terms/first-roots.gz'}),{times:1})
 await open()
 await panel.getByText(/Proof comparison unavailable/).waitFor()
 assert.equal(await buttons.count(),0)
 await open()
 await open()
 await panel.getByText(/matching exported statements/).waitFor()
 const extra=packet('bracket-routes')
 const signed=extra['SBracket.exact_time'],crossing=extra['CrossingData.crossing']
 const fold=packet(746)
 const expected=[
  [bundle['JacobiFull.exact_first_time'],'JacobiFull.left_exact_time'],
  [packet(839),signed.name],[signed,crossing.name],
  [crossing,'CrossingData.exists_branch'],[crossing,'CrossingData.unique_branch'],
  [extra['AtlasRoots.first_via_fold'],fold.name],[fold,'SE2Article.circle_crossing'],
  [packet(153),'SE2Article.folded_crossing'],[packet(154),'CrossingData.plus_mono'],
  [fold,'SBracket.J2_zero_iff_fold','Iff.mpr'],[fold,'SBracket.J2_zero_iff_fold','Iff.mp']
 ]
 assert.equal(await buttons.count(),expected.length)
 for(const [i,[z,name,direction]] of expected.entries()){
  const button=buttons.nth(i)
  await button.click()
  const box=panel.locator('.routeProof')
  assert((await box.locator(':scope > code').innerText()).includes(z.name))
  const path=await box.locator('.active').getAttribute('data-route')
  const hit=checkUse(z,path)
  assert.equal(hit.name,name)
  if(direction)assert(hit.calls.includes(direction))
  assert(await p.locator('#modal').evaluate(x=>x.scrollWidth<=x.clientWidth))
  await box.getByText('Return to explanation').click()
  assert(await button.evaluate(b=>b===document.activeElement))
 }
 await open()
}
async function check(browser,width){
 const p=await browser.newPage({viewport:{width,height:820}})
 p.setDefaultTimeout(8500)
 const errors=[]
 p.on('pageerror',err=>errors.push(err.message))
 p.on("requestfailed",r=>console.log(r.url(),r.failure()))
 p.on("pageerror",err=>console.log(err.message))
 await p.goto(start)
 const guides=p.locator('#reader .guides')
 await guides.waitFor()
 assert.deepEqual(await guides.locator('button').allTextContents(),['First root','Continuity','Branches','Extrema'])
 assert((await guides.boundingBox()).height<=44)
 await p.click('#reader [data-roots]')
 await compareRoutes(p)
 await p.click('#root-crossing summary')
 assert.match(await p.innerText('#root-crossing'),/cannot be zero twice/)
 await p.focus('#root-phase')
 await p.keyboard.press('Home')
 assert.equal(await p.getAttribute('#root-phase','aria-valuetext'),'0.00')
 assert.match(await p.innerText('#root-meetingText'),/0[.]0000/)
 await p.check('#root-weak')
 assert.match(await p.innerText('#root-meetingText'),/Every p from 0 to ¼/)
 assert(await p.isDisabled('#root-phase'))
 assert(await p.locator('#modal').evaluate(x=>x.scrollWidth<=x.clientWidth))
 const crossing=p.locator('.crossingEvidence')
 await p.route('**/terms/154.gz',route=>route.fulfill({path:__dirname+'/public/terms/591.gz'}),{times:1})
 await crossing.locator('summary').click()
 await crossing.getByText(/Crossing proof unavailable/).waitFor()
 assert.equal(await crossing.locator('button').count(),0)
 await crossing.locator('summary').click()
 await crossing.locator('summary').click()
 const uses=crossing.locator('.positions button')
 const paths=new Set()
 for(const [i,name] of ['plus_mono','hs','hz','intermediate_value_Icc','injOn','hm'].entries()){
  const button=uses.nth(i)
  await button.click()
  assert.equal(await crossing.locator('mark').innerText(),name)
  const term=crossing.locator('.inspection .active')
  const path=await term.getAttribute('data-route')
  paths.add(path)
  if(['hs','hz','hm'].includes(name)){
   const binder=crossing.locator('.inspection .binder')
   assert.equal(await binder.innerText(),'↖ '+name)
   await binder.click()
   assert.notEqual(await term.getAttribute('data-route'),path)
   await crossing.getByText('Cited occurrence').click()
   assert.equal(await term.getAttribute('data-route'),path)
  }else assert((await term.innerText()).includes(name))
  assert(await p.locator('#modal').evaluate(x=>x.scrollWidth<=x.clientWidth))
  await crossing.getByText('Return to explanation').click()
  assert(await button.evaluate(b=>b===document.activeElement))
 }
 assert.equal(paths.size,6)
 assert(await p.isChecked('#root-weak'))
 await p.uncheck('#root-weak')
 await p.click('#root-crossing summary')
 const buttons=p.locator('#roots [data-position]')
 assert.equal(await buttons.count(),18)
 const routes=new Set(),terms=new Set()
 for(const b of await buttons.all()){
  await b.click()
  await p.waitForSelector('.inspection')
  const name=await p.innerText('.position > code')
  const path=await p.locator('.inspection details code').first().textContent()
  const ref=checkUse(bundle[name],path)
  assert.equal(await p.locator('.inspection .branch b').first().textContent(),ref.name)
  const index=await b.getAttribute('data-position')
  if(index==='3,1')assert(ref.calls.includes('Iff.mpr'))
  if(index==='3,2')assert(ref.calls.includes('Iff.mp'))
  routes.add(name+' '+path)
  terms.add(name)
  assert.equal(await p.locator('#modal').evaluate(x=>x.scrollWidth-x.clientWidth),0)
  await p.click('.position > button:first-of-type')
  assert(await b.evaluate(b=>b===document.activeElement))
 }
 assert.equal(routes.size,18)
 assert.equal(terms.size,8)
 for(const answer of ['yes','no']){
  await p.click('#roots [data-answer="'+answer+'"]')
  assert.match(await p.textContent('#root-meetingText'),/One root/)
  assert.match(await p.innerText('#roots .challenge [role=status]'),answer==='no'?/Correct/:/Check the interval/)
 }
 await p.click('#close')
 for(const [guide,index,clause] of [['roots','5,1','root'],['roots','4,2','time'],['continuity','3,0','continuity']]){
  await p.click('#reader [data-'+guide+']')
  await p.click('[data-position="'+index+'"]')
  await p.click('.position .passage')
  await p.waitForSelector('[data-clause="'+clause+'"].selectedLink')
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.clause),clause)
  assert.equal(await p.getAttribute('main','data-mode'),'article')
 }
 await p.click('[data-clause=root]')
 await p.click('#modal [data-open-clause=root]')
 await p.click('#proof [data-roots]')
 await p.route('**/terms/first-roots.gz',route=>route.fulfill({path:__dirname+'/public/terms/591.gz'}))
 await p.click('[data-position="0,0"]')
 await p.waitForSelector('.position:has-text("unavailable")')
 assert.equal(await p.locator('.inspection').count(),0)
 assert.deepEqual(errors,[])
 await p.close()
 console.log(width,'11 bracket positions, 18 uses in eight proofs, both directions, three clause returns and swapped bundle passed')
}
async function run(){
 const browser=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(browser,width)}finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
