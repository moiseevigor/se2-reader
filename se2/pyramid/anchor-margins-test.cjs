const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const reference=JSON.parse(execFileSync('python3',['-B','-c',String.raw`
from fractions import Fraction as F
import re,json
s=open('public/lean/PairClockAnchors.lean').read()
l,u,f=[[F(x.strip()) for x in t.split(',')] for t in re.findall(r'!\[([^\]]+)\]',s)[:3]]
b=F(re.search('upperBirthLower : ℚ := (.*)',s)[1])
results={}
for i in range(9):
    for j in [None,*range(9)]:
        upper=b if j is None else l[j]
        gap=upper-u[i]-F(4,3)
        limit=F('2.524' if j is None else '0.0457')
        eligible=j is None or (i<j and f[i]!=f[j])
        key=str(i) if j is None else f'{i},{j}'
        results[key]=[eligible,gap>limit,str(gap.numerator),str(gap.denominator)]
print(json.dumps(results))
`],{cwd:__dirname,encoding:'utf8'}))
const url='http://127.0.0.1:8766/#book=2&claim=46&mode=lean&id='
async function test(browser,width){
 const page=await browser.newPage({viewport:{width,height:750}})
 page.setDefaultTimeout(5500)
 const errors=[]
 page.on('pageerror',err=>errors.push(err))
 const result=page.locator('.marginResult')
 for(const id of [1077,1076]){
  await page.goto(url+id)
  await result.waitFor({state:'attached'})
  if(width<=960)await page.click('button[data-panel=evidence]')
  await result.waitFor()
  const old=id===1077
  assert.match(await result.innerText(),old?/0\.045743/:/2\.524187/)
  if(width===1280){
   const rows=await page.evaluate(async earlier=>{
    const {comparisons}=await import('./anchor-margins.js')
    const raw=await fetch('lean/PairClockAnchors.lean').then(r=>r.text())
    return comparisons(raw,earlier).map(row=>[earlier?[row.i,row.j].join(','):String(row.i),row.applies,row.pass,...row.gap.map(String)])
   },old)
   assert.equal(new Set(rows.map(r=>r[0])).size,old?81:9)
   for(const [key,eligible,pass,n,d] of rows){
    const [expected,verdict,num,den]=reference[key]
    assert.equal(eligible,expected)
    assert.equal(pass,verdict)
    assert.equal(BigInt(n)*BigInt(den),BigInt(num)*BigInt(d))
   }
  }
  await page.click('.anchorMargins summary')
  assert.match(await page.innerText('.anchorMargins details'),old?/32 of 32.*0 of 4/:/9 of 9/)
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
  if(old){
   await page.click('[data-example=reverse]')
   assert.match(await result.innerText(),/Index order fails/)
   await page.click('[data-example=same]')
   assert.match(await result.innerText(),/−1\.313361/)
   await page.selectOption('.anchorMargins [name=j]','5')
   assert.match(await result.innerText(),/both conditions/)
   await page.selectOption('.anchorMargins [name=j]','6')
  }
  const before=await result.innerText()
  for(const path of old?['type/body/body/domain','type/body/body/body/domain','value']:['type/domain','value']){
   await page.click('.anchorMargins [data-route="'+path+'"]')
   await page.waitForSelector('#finder .active[data-route="'+path+'"]')
   await page.click('#finder button:has-text("Return to comparison")')
   await result.waitFor()
   assert.equal(await result.innerText(),before)
   assert.ok(await result.evaluate(el=>{
    const rect=el.getBoundingClientRect()
    const panel=document.querySelector('#evidence').getBoundingClientRect()
    return document.activeElement===el&&rect.top>=panel.top&&rect.bottom<=panel.bottom
   }))
  }
 }
 await page.route('**/lean/PairClockAnchors.lean',r=>r.fulfill({body:'changed'}))
 await page.reload()
 await page.getByText(/Comparison unavailable/).waitFor({state:'attached'})
 assert.equal(await result.count(),0)
 assert.deepEqual(errors,[])
 await page.close()
 console.log(width,'clock conditions, return and source mismatch passed')
}
async function run(){
 const browser=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{for(const width of [1280,390,320])await test(browser,width)}
 finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
