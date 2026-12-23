const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url='http://127.0.0.1:8766/#book=0&claim=3&id=589&mode=lean'
const cases=[
 ['phase',597,'Eq'],['root',591,'IsLeast'],['root',594,'Iff'],['time',591,'HMul.hMul'],
 ['continuity',590,'rootOnTurns'],['branches',594,'Exists'],['branches',596,'Insert.insert'],
 ['branches',595,'ite'],['extrema',592,'And'],['extrema',598,'Set.Icc'],
 ['extrema',593,'Set.Icc'],['cut',589,'published_cut_formula']
]
async function check(browser,width){
 const page=await browser.newPage({viewport:{width,height:740}})
 page.setDefaultTimeout(6000)
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 await page.goto(url)
 const visited=new Set()
 const jump=page.locator('#proof [data-statement]')
 const active=page.locator('#finder .termTree .active')
 const back=page.locator('#finder [data-return-scope]')
 const fits=()=>page.evaluate(()=>evidence.scrollWidth<=evidence.clientWidth&&document.documentElement.scrollWidth<=innerWidth)
 for(const [key,id,name] of cases){
  const mark=page.locator('#reader [data-clause="'+key+'"]').first()
  await mark.evaluate(m=>m.scrollIntoView({block:'center'}))
  const top=await page.locator('#reader').evaluate(r=>r.scrollTop)
  await mark.click()
  await page.waitForSelector('[data-scope-key="'+key+'"] [data-statement]')
  if(await page.getAttribute('#witness','data-id')!==String(id)){
   await page.evaluate(id=>document.querySelector('#witness [data-witness="'+id+'"]').click(),String(id))
   await page.waitForSelector('.where [data-locate="'+id+'"]')
   await page.waitForSelector('[data-scope-key="'+key+'"][data-scope-id="'+id+'"] [data-statement]')
  }
  const route=await jump.getAttribute('data-statement')
  assert(route.startsWith('type'))
  visited.add(id+'/'+route)
  assert(await fits())
  await jump.click()
  await back.waitFor()
  assert.equal(await active.getAttribute('data-route'),route)
  assert((await active.getAttribute('aria-label'))?.endsWith(name),key+' '+id)
  assert(await fits())
  if(key==='root'&&id===591){
   await page.reload()
   await back.waitFor()
   await page.locator('#finder .termTree [data-route=value]').first().click()
   await page.locator('.scopeReturn [data-route]').click()
   assert.equal(await active.getAttribute('data-route'),route)
  }
  await back.click()
  await page.waitForSelector('[data-scope-key="'+key+'"][data-scope-id="'+id+'"] [data-statement]')
  assert(await jump.evaluate(b=>b===document.activeElement&&b.getBoundingClientRect().bottom<=innerHeight+1))
  assert.equal(await page.getAttribute('#witness','data-id'),String(id))
  if(width>960&&key!=='root')assert.equal(await page.locator('#reader').evaluate(r=>r.scrollTop),top)
  await page.click('#passagePreview')
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.clause),key)
 }
 assert.equal(visited.size,12)
 const guards=await page.evaluate(async()=>{
  const {clauseScope}=await import('./clause-scope.js')
  const {fetchTerm}=await import('./term.js')
  const t=(await (await fetch('atlas.json')).json())[591]
  const z=await fetchTerm(591,t)
  const valid=!!clauseScope('root',591,z,t)
  const stale=!!clauseScope('root',591,z,{...t,sha:'changed'})
  const wrong=!!clauseScope('extrema',591,z,t)
  const mismatch=!!clauseScope('root',591,{...z,name:'other'},t)
  const op=z.payloads.find(p=>p.name==='IsLeast')
  op.name='Changed'
  return [valid,stale,wrong,mismatch,!!clauseScope('root',591,z,t)]
 })
 assert.deepEqual(guards,[true,false,false,false,false])
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'12 statement positions and reading returns passed')
}
;(async()=>{
 const b=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(b,width)}
 finally{await b.close()}
})()
