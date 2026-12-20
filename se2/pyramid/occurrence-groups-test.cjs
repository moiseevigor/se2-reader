const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const terms=require('./public/atlas.json')
const base='http://127.0.0.1:8766/#book=1&mode=lean&view=tree&claim='
async function check(browser,width){
 const page=await browser.newPage({viewport:{width,height:820}})
 page.setDefaultTimeout(7500)
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 const box=page.locator('#finder .occurrenceGroups')
 const active=page.locator('#finder .termTree .active')
 const selected=()=>active.getAttribute('data-route')
 const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth&&
  document.querySelector('#content').scrollWidth<=document.querySelector('#content').clientWidth))
 async function open(id,claim,counts){
  await page.goto(base+claim+'&id='+id+'&route='+terms[id].path)
  await page.waitForSelector('#finder .termTree .active[data-route="'+terms[id].path+'"]')
  await box.locator('summary').click()
  await box.locator('table').waitFor()
  assert.deepEqual(await box.locator('td').allTextContents(),counts.map(String))
  await fits()
 }
 for(const id of [1405,1407]){
  await open(id,24,[0,1,0,1])
  await box.getByText('Inspect binder accepted →').click()
  assert.equal(await selected(),'value/body')
  await page.getByText('Find uses of accepted',{exact:true}).click()
  assert.match(await page.innerText('#finder .results'),/of 1/)
  assert.match(await page.innerText('.argumentUse'),/Argument 2 of 2 · passing/)
  assert.equal(await page.getAttribute('#finder .binder','data-route'),'value/body')
  const argument=await selected()
  await page.click('.argumentUse button')
  assert.equal(await selected(),argument.slice(0,-4)+'/fn/fn')
  assert.match(await active.innerText(),/\.passing/)
  await page.getByText('← Return to constant',{exact:true}).click()
  assert.equal(await selected(),terms[id].path)
  await box.locator('table').waitFor()
 }
 await open(278,17,[1,1,65,5])
 for(const group of ['type-inside','type-outside','value-outside','value-inside']){
  await box.locator('[data-group="'+group+'"]').click()
  const path=await selected()
  const [side,...parts]=path.split('/')
  assert.equal(side,group.split('-')[0])
  assert.equal(parts.includes('type')||parts.includes('domain'),group.endsWith('-inside'))
  assert.match(await active.innerText(),/\.transverse/)
  assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('route'),path)
  await fits()
 }
 await open(1422,37,[1,0,942,10])
 await box.locator('[data-group="value-outside"]').click()
 await box.locator('input').fill('942')
 await box.getByText('Open path').click()
 assert.match(await box.innerText(),/942 of 942/)
 const last=await selected()
 await page.reload()
 await box.locator('summary').click()
 await box.getByText(/942 of 942/).waitFor()
 assert.equal(await selected(),last)
 await fits()
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'binder uses, call head, four path groups and reload of 942nd occurrence passed')
}
;(async()=>{
 const b=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(b,width)}
 finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
