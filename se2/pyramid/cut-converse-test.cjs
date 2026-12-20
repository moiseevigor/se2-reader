const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const url='http://127.0.0.1:8766/#book=0&claim=3&id=589&mode='
const expected=['published_cut_formula','mul_le_mul_of_nonneg_left',"mul_right_inj'",'JacobiFull.firstRoot_lower_iff',
 'h','IsLeast.unique','JacobiConcrete.FirstRoot.physical_extreme_phases','JacobiConcrete.FirstRoot.conditional_cut_comparison',
 'JacobiFull.p0_pos','lt_two_mul_self','JacobiConcrete.FirstRoot.least_stationary_time','JacobiFull.firstRoot_spec']
async function test(browser,width,mode){
 const page=await browser.newPage({viewport:{width,height:820}})
 page.setDefaultTimeout(7500)
 const errors=[]
 let packets=0
 page.on('pageerror',err=>errors.push(err.message))
 page.on('request',req=>{if(req.url().endsWith('/terms/cut-converse.gz'))packets++})
 await page.goto(url+mode)
 await page.locator('#reader [data-clause=cut]').first().click()
 const article=mode==='article'
 const host=page.locator(article?'#modal':'#proof')
 const panel=host.locator('.cutConverse')
 await panel.locator(':scope > summary').click()
 const choices=panel.locator(':scope > .switch button')
 const result=panel.locator(':scope > [role=status]')
 assert.match(await result.innerText(),/never attains/)
 await choices.nth(1).click()
 assert.match(await result.innerText(),/exactly when/)
 assert.equal(packets,0)
 const evidence=panel.locator('details > summary').first()
 await page.route('**/terms/cut-converse.gz',route=>route.fulfill({path:__dirname+'/public/terms/589.gz'}),{times:1})
 await evidence.click()
 await panel.getByText(/packet unavailable/).waitFor()
 assert.equal(await panel.locator('.positions').count(),0)
 await evidence.click()
 await evidence.click()
 await panel.getByText(/packet hash matched/).waitFor()
 const buttons=panel.locator('.positions button')
 assert.equal(await buttons.count(),expected.length)
 for(const [i,name] of expected.entries()){
  const button=buttons.nth(i)
  await button.click()
  const box=panel.locator('.routeProof')
  assert((await box.locator(':scope > p').innerText()).length>25)
  if(i===0||i===4){
   assert.equal(await box.locator('.binder').innerText(),'↖ '+name)
   await box.locator('.binder').click()
   assert.equal(await box.locator('.active b').innerText(),name)
   await box.getByText('Cited occurrence').click()
   assert.equal(await box.locator('.binder').innerText(),'↖ '+name)
  }else assert.equal(await box.locator('.active b').innerText(),name)
  assert(await host.evaluate(x=>x.scrollWidth<=x.clientWidth&&document.documentElement.scrollWidth<=innerWidth))
  await box.getByText('Return to explanation').click()
  assert(await button.evaluate(b=>b===document.activeElement))
 }
 assert.equal(await choices.nth(1).getAttribute('aria-pressed'),'true')
 assert.equal(await page.getAttribute('main','data-mode'),mode)
 assert.equal(packets,2)
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,mode,'two candidates, 12 positions, binders and packet recovery passed')
}
;(async()=>{
 const b=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])for(const mode of ['article','lean'])await test(b,width,mode)}
 finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
