const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const terms=require('./public/atlas.json')
const base='http://127.0.0.1:8766/'
async function run(browser,width){
 const page=await browser.newPage({viewport:{width,height:800}})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.setDefaultTimeout(7500)
 for(const [book,claim,id,target,kind,labels] of [
  [2,8,1295,841,'StrictMonoOn',['point a','a ∈ s','point b','b ∈ s','a < b']],
  [1,31,846,845,'Not',['proof of P']],
  [1,11,289,290,'Function.Injective',['point a','point b','f a = f b']],
  [2,8,1268,1277,null,[]],
  [2,10,1278,1277,'ContinuousAt',['set V','V is a neighborhood of f x']]
 ]){
  const head='value'+terms[id].links.value[target]
  const root=head.replace(/(\/fn)+$/,'')
  const count=(head.length-root.length)/3
  await page.goto(base+'#book='+book+'&claim='+claim+'&id='+id+'&mode=lean&view=tree&route='+head)
  const panel=page.locator('#finder .callInputs').filter({hasText:terms[target].title})
  const open=()=>panel.locator('summary').click()
  await open()
  const select=panel.locator('select')
  await select.waitFor()
  if(!kind){
   assert.equal(await select.locator('option').count(),8)
   assert.doesNotMatch(await panel.innerText(),/Applying the result|· Result ·/)
   continue
  }
  assert.ok((await panel.innerText()).includes('Applying the result · '+kind))
  assert.deepEqual(await select.locator('option').allTextContents().then(xs=>xs.filter(x=>x.includes(' · Result · '))),labels.map((label,j)=>(count-labels.length+j+1)+' · Result · '+label))
  const positions=target===841?[1,3,4]:[count-1]
  for(const i of positions){
   await select.selectOption(String(i))
   if(target===841)assert.ok((await panel.innerText()).includes(['','5 · ha','','6 · hm','Local binder · lt'][i]))
   await panel.getByText('Inspect argument →').click()
   assert.equal(await page.getAttribute('#finder .termTree .active','data-route'),root+'/fn'.repeat(count-i-1)+'/arg')
   if(i===4)await page.reload()
   await open()
   await select.waitFor()
   assert.equal(await select.inputValue(),String(i))
   assert.equal(await page.locator('#content').evaluate(el=>el.scrollWidth-el.clientWidth),0)
   await panel.getByText('Called theorem here →').click()
   await open()
   await select.waitFor()
  }
 }
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'monotonicity premises, negation, injectivity, neighborhoods, exact locations and return passed')
}
;(async()=>{
 const b=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await run(b,width)}
 finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
