const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {chromium}=require('playwright')
const terms=require('./public/atlas.json')
const start='http://127.0.0.1:8766/#book=2&claim=43&mode=article'
const text=fs.readFileSync(path.join(__dirname,'public/inversion_counts_se2.tex'),'utf8')
const rows=text.split('\\label{prop:nine-source-interval}')[1].split('\\midrule')[1].split('\\bottomrule')[0]
 .trim().split('\n').map(line=>line.split('&').slice(1).map(s=>Number(s.match(/\d+/)[0])))
assert.deepEqual(rows.map(row=>row[0]),[7,8,9,10,11])
async function check(browser,width){
 const page=await browser.newPage({viewport:{width,height:800}})
 const errors=[]
 page.setDefaultTimeout(7500)
 page.on('pageerror',err=>errors.push(err.message))
 const window=page.locator('.winding .window')
 const guide=page.locator('.winding')
 await page.goto(start)
 await page.click('.winding > summary')
 assert.equal(await page.isVisible('#evidence'),false)
 assert.match(await window.innerText(),/9 \+ 4 = 13 sources/)
 for(const [k,[zero,...periods]] of rows.entries()){
  await window.locator('select').selectOption(String(k))
  assert.deepEqual((await window.locator('.periods b').allTextContents()).map(Number),periods)
  const input=window.locator('input')
  await input.press('Home')
  for(let m=0;m<=6;m++){
   if(m)await input.press('ArrowRight')
   const count=Array.from({length:2*m+1},(_,i)=>i===m?zero:1).reduce((a,b)=>a+b)
   assert((await window.locator('output').innerText()).endsWith('= '+count+' sources'))
  }
 }
 const verify=async()=>{
  await page.waitForSelector('#reader[data-key="2-43"] .winding[open]')
  assert.equal(await window.locator('select').inputValue(),'4')
  assert.equal(await window.locator('input').inputValue(),'6')
  assert.equal(await page.locator('#reader').evaluate(el=>el.scrollWidth-el.clientWidth),0)
 }
 await verify()
 for(const claim of [44,25,1,31]){
  await page.click('.winding [data-fold="2,'+claim+'"]')
  await page.waitForSelector('#reader[data-key="2-'+claim+'"] .winding[open]')
  assert.equal(await page.isVisible('#evidence'),false)
  assert.match(await window.innerText(),/11 \+ 12 = 23 sources/)
  await page.click('[data-caller]')
  await verify()
 }
 await guide.locator('.windingLinks summary').click()
 for(const id of [1227,1232,1226,749,751,750,752]){
  const selector='[data-winding="'+id+'"]'
  await page.click(selector)
  await page.waitForSelector('.windingNote')
  const q=new URLSearchParams(new URL(page.url()).hash.slice(1))
  assert.equal(q.get('id'),String(id))
  assert.equal(q.get('route'),terms[id].path)
  assert.equal(await page.locator('#finder .active').getAttribute('data-route'),terms[id].path)
  assert((await page.innerText('#finder .active')).includes(terms[id].dep))
  if(id===752){
   await page.reload()
   await page.waitForSelector('.windingNote')
   assert.match(await page.innerText('.windingNote'),/outside this result/)
  }
  await page.click('[data-show-winding]')
  assert.match(await window.innerText(),/11 \+ 12 = 23 sources/)
  await page.click('[data-caller]')
  await verify()
  await page.waitForSelector('.windingLinks[open]')
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.winding),String(id))
 }
 await page.route('**/atlas.json',async route=>{
  const copy=structuredClone(terms)
  copy[752].path='value'
  await route.fulfill({json:copy})
 })
 await page.reload()
 await page.waitForSelector('.winding')
 assert.equal(await page.locator('[data-winding]').count(),0)
 assert.match(await guide.textContent(),/unavailable for this edition/)
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'35 window counts, 4 article returns, 7 Lean positions, reload and altered index passed')
}
;(async()=>{
 const b=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(b,width)}finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
