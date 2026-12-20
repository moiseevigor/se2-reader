const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const url='http://127.0.0.1:8766/#book=0&claim=3&id=589&mode=lean'
async function check(browser,width){
 const page=await browser.newPage({viewport:{width,height:760}})
 page.setDefaultTimeout(6000)
 const errors=[]
 page.on('pageerror',err=>errors.push(err))
 await page.goto(url)
 await page.waitForSelector('[data-level=conditional]')
 await page.locator('[data-level=conditional]').first().click()
 await page.locator('#statementInputs').waitFor({state:'attached'})
 if(width<=960)await page.click('button[data-panel=article]')
 await page.evaluate(()=>document.querySelector('#reader').scrollTop=210)
 const top=()=>page.evaluate(()=>document.querySelector('#reader').scrollTop)
 const initial=await top()
 assert.ok(initial>0)
 if(width<=960)await page.click('button[data-panel=evidence]')
 await page.click('#proof summary:has-text("Formal assumptions")')
 await page.selectOption('#statementInputs select','5')
 assert.match(await page.innerText('#statementInputs [role=status]'),/1 reference in the proof/)
 const path='/body'.repeat(5)
 const wait=route=>page.waitForSelector('#finder .active[data-route="'+route+'"]')
 const use=await page.getAttribute('#statementInputs button:has-text("See reference")','data-route')
 assert.equal(use,await page.getAttribute('.cutSteps button:has-text("Follow the single reference")','data-route'))
 await page.click('#statementInputs button:has-text("See reference")')
 await wait(use)
 assert.match(await page.innerText('#finder .inputTrace'),/published_cut_formula/)
 await page.click('#finder .inputTrace button:has-text("Statement type")')
 await wait('type'+path+'/domain')
 await page.click('#finder .inputTrace button:has-text("Proof input")')
 await wait('value'+path)
 await page.click('#finder button:has-text("Find uses of published_cut_formula")')
 await wait(use)
 if(width<=960)await page.click('button[data-panel=article]')
 assert.equal(await top(),initial)
 if(width<=960)await page.click('button[data-panel=evidence]')
 await page.reload()
 await wait(use)
 assert.match(await page.innerText('#finder .inputTrace'),/published_cut_formula/)
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
 if(width<=960)await page.click('button[data-panel=article]')
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'published identity round trip and reload')
}
async function exceptions(browser){
 const page=await browser.newPage({viewport:{width:320,height:760}})
 page.setDefaultTimeout(6000)
 for(const [book,claim,id] of [[1,13,830],[2,37,114],[2,37,64],[1,28,1168],[2,46,1076]]){
  await page.goto(url.split('#')[0]+'#'+new URLSearchParams({book,claim,id,mode:'lean'}))
  await page.waitForSelector('#statementInputs',{state:'attached'})
  await page.click('button[data-panel=evidence]')
  await page.click('#proof summary:has-text("Formal assumptions")')
  const host=page.locator('#statementInputs')
  if(id===830){
   await host.locator('select').selectOption('11')
   assert.match(await host.innerText(),/No explicit references/)
   assert.equal(await host.locator('button').count(),2)
   assert.match(await page.innerText('#proof .formula'),/_hE : 0<E/)
  }else if(id===114){
   await host.locator('select').selectOption('3')
   assert.match(await host.innerText(),/substituting their values/)
   assert.equal(await host.locator('option').count(),5)
  }else if(id===1168){
   await host.locator('select').selectOption('4')
   assert.match(await host.innerText(),/6 extra local definitions/)
   await host.getByText('Proof input →').click()
   const path='value'+'/body'.repeat(10)
   await page.waitForSelector('#finder .active[data-route="'+path+'"]')
   await page.click('#finder .inputTrace button:has-text("Statement type")')
   assert.equal(await page.getAttribute('#finder .active','data-route'),'type'+'/body'.repeat(4)+'/domain')
  }else if(id===1076){
   assert.match(await host.innerText(),/counts are unknown/)
   assert.equal(await host.locator('select').count(),0)
   await host.locator('button').first().click()
   await page.waitForSelector('#finder .active[data-route="type/domain"]')
   assert.equal(await page.locator('#finder .inputTrace').count(),0)
  }else{
   await host.locator('select').selectOption('10')
   assert.match(await host.locator('option:checked').innerText(),/b → x/)
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320)
 }
 await page.close()
 console.log('Unused, substituted, renamed, shifted and unmatched inputs passed')
}
async function run(){
 const browser=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await check(browser,width)
  await exceptions(browser)}
 finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
