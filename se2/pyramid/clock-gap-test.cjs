const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const terms=require('./public/atlas.json')
const start='http://127.0.0.1:8766/#book=2&claim=45&mode=article'
async function check(browser,width){
 const p=await browser.newPage({viewport:{width,height:800}})
 const errors=[]
 p.on('pageerror',err=>errors.push(err.message))
 p.setDefaultTimeout(6000)
 await p.goto(start)
 await p.click('.clockGap summary')
 const guide=p.locator('.clockGap'),slider=guide.locator('input')
 assert.equal(await p.isVisible('#evidence'),false)
 await slider.press('Home')
 for(let i=0;i<=40;i++){
  const v=i/20
  if(i)await slider.press('ArrowRight')
  const sections=await guide.locator('line').evaluateAll(lines=>lines.map(l=>['x1','x2','y1','y2'].map(k=>+l.getAttribute(k))))
  assert.equal(sections.length,v<1?2:1)
  assert.equal(await guide.locator('circle').count(),v>0&&v<1?4:2)
  for(const [a,b,y,z] of sections){
   assert.equal(y,z)
   assert.equal(y,216-100*v)
   assert(v===0?a===b:a<b)
   const g=x=>(((x-180)/100)**2-1)**2
   for(const x of [a,b])assert(Math.abs(g(x)-v)<1e-10)
   assert(g((a+b)/2)<=v+1e-10)
  }
  const model=(p,v)=>{
   const x=(p-180)/100
   return 3+x+(x*x-1)**2-v
  }
  const total=sections.reduce((s,[a,b])=>s+model(b,v)-model(a,v),0)
  const shown=Number((await guide.locator('.widths').textContent()).split('≈').at(-1))
  assert(Math.abs(shown-total)<0.000501)
  assert.equal(await p.evaluate(()=>reader.scrollWidth-reader.clientWidth),0)
 }
 await slider.press('ArrowLeft')
 await guide.locator('[data-fold]').click()
 await p.waitForSelector('#reader[data-key="2-46"]')
 await p.click('[data-caller]')
 await p.waitForSelector('.clockGap[open]')
 assert.equal(await slider.inputValue(),'1.95')
 for(const [i,id] of [1085,1082,1081,1081].entries()){
  await guide.locator('[data-clock="'+i+'"]').click()
  await p.waitForSelector('.clockNote')
  const route=await p.locator('#finder .active').getAttribute('data-route')
  assert.equal(new URLSearchParams(new URL(p.url()).hash.slice(1)).get('id'),String(id))
  if(i<3)assert.equal(route,terms[id].path)
  else{
   await p.reload()
   await p.waitForSelector('.clockNote')
   assert.equal(await p.locator('#finder .active').getAttribute('data-route'),route)
   assert.equal(await p.locator('#finder .binder').first().getAttribute('data-route'),'value'+'/body'.repeat(10))
   assert.match(await p.innerText('#finder .binder'),/birth/)
  }
  await p.click('[data-clock-back]')
  assert.equal(await slider.inputValue(),'1.95')
  await p.click('[data-caller]')
  await p.waitForFunction(k=>document.activeElement.dataset.clock===k,String(i))
  assert.equal(await slider.inputValue(),'1.95')
 }
 await p.route('**/atlas.json',route=>{
  const copy=structuredClone(terms)
  copy[1081].path='value'
  return route.fulfill({json:copy})
 })
 await p.reload()
 await p.waitForSelector('.clockGap')
 assert.equal(await guide.locator('[data-clock]').count(),0)
 assert.match(await guide.textContent(),/unavailable for this edition/)
 assert.deepEqual(errors,[])
 await p.close()
 console.log(width,'41 slices, family comparison, 4 Lean positions, reload, return and stale reference passed')
}
;(async()=>{
 const b=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(b,width)}finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
