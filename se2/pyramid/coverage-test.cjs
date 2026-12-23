// Run with a separate Playwright install against the localhost reader.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
async function test(){
 const b=await chromium.launch(process.env.CHROME ? {channel:'chrome'} : {})
 try{
 const p=await b.newPage({viewport:{width:1480,height:940}})
 const errors=[]
 p.setDefaultTimeout(6000)
 p.on('pageerror',err=>errors.push(err.message))
 const wait=selector=>p.waitForSelector(selector),click=selector=>p.locator(selector).first().click()
 const delay=()=>p.waitForTimeout(300)
 await p.goto('http://127.0.0.1:8766/')
 await wait('#proof[data-ready]');const coverage=await p.evaluate(async()=>{
let books=await fetch('books.json').then(r=>r.json()),terms=await fetch('atlas.json').then(r=>r.json()),{annotateClaim}=await import('./coverage.js'),total=0,stats=[],unique=new Set()
const {readingEdition,checkedPdf}=await import('./editions.js')
for(let [i,b] of books.entries()){
 await checkedPdf(b,b.file.replace('.tex','.pdf'))
 let n=0,bad=[]
 for(let [j,c] of b.claims.entries()){
 let el=document.createElement('div')
 const {fragment:html,lines,problem}=await readingEdition(b,c,i+'-'+j)
 if(problem)throw Error(c.id+' '+problem)
 el.innerHTML=html
 const before=el.textContent
 annotateClaim(el,c,terms,lines,await (await import('./clauses.js')).matchesEdition(html,lines,b,c.id))
 if(before!==el.textContent)throw Error('text')
 let ids=new Set([...el.querySelectorAll('[data-links]')].flatMap(x=>x.dataset.links.split(',').map(Number)))
 if(!ids.size)bad.push(j)
 for(let id of ids){if(!c.ids.includes(id))throw Error('wrong parent');unique.add(id)};n+=ids.size
 }
 stats.push([i,n,bad]);total+=n
}return {stats,total,unique:unique.size}
})
 assert.equal(coverage.unique,1837)
 console.log(coverage)
 await wait('#proof[data-ready]')
// Contents must work with the entire geometry column hidden.
await click('#modes [data-mode=lean]')
await click('#browse')
await click('#modal [data-pick="0,0"]')
await wait('#reader[data-key="0-0"]')
await click('#browse')
await click('#modal [data-pick="0,3"]')
await wait('#reader[data-key="0-3"]')
const phrase='[data-links="591,594"]'
for(const width of [1280,980,768,390,320]){
 await p.setViewportSize({width,height:740})
 await delay()
 assert.deepEqual(await p.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight]),[width,740])
 await p.locator(phrase).first().evaluate(el=>el.scrollIntoView({block:'center'}))
 const top=await p.evaluate(()=>reader.scrollTop)
 await click(phrase)
 await wait('#proof h3')
 await wait('#witness summary:has-text("Also linked to the selected text · 1")')
 await p.evaluate(id=>document.querySelector('#witness [data-witness="'+id+'"]')?.click(),'594')
 await wait('.where [data-locate="594"]')
 assert.match(await p.locator('#passagePreview').innerText(),/has exactly one solution/)
 assert.equal(await p.locator('#passagePreview .katex').count(),4)
 assert.equal(await p.evaluate(()=>evidence.scrollWidth===evidence.clientWidth),true)
 await p.evaluate(()=>evidence.scrollTop=500)
 if(width<=960)await click('#panels [data-panel=article]')
 await click(phrase)
 await wait('#proof h3')
 assert.equal(await p.evaluate(()=>evidence.scrollTop),0)
 if(width<=960)await click('#panels [data-panel=article]')
 assert.equal(await p.evaluate(()=>reader.scrollTop),top)
 await p.locator(phrase).first().press('Enter')
 await wait('#passagePreview')
 await p.locator('#passagePreview').press('Enter')
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.clause),'root')
 assert.equal(await p.evaluate(()=>document.activeElement.tabIndex),0)
}
await click('#modes [data-mode=geometry]');await wait('#panels [data-panel=map]');const saved=await p.evaluate(()=>reader.scrollTop)
await click('#format')
await wait('.page')
await click('#prev')
await wait('#paperFoot select')
assert.equal(await p.locator('#paperFoot option').count(),4)
// Trigger a pending page measurement, then keep the PDF hidden past its debounce.
await p.evaluate(()=>{
 document.querySelector('#paper').dispatchEvent(new Event('scroll'))
 document.querySelector('#panels [data-panel=map]').click()
})
await delay()
assert.equal(await p.inputValue('#page'),'6')
await click('#panels [data-panel=article]')
await delay()
assert.equal(await p.inputValue('#page'),'6')
await click('#format')
await wait('#reader')
assert.equal(await p.evaluate(()=>reader.scrollTop),saved)
await p.setViewportSize({width:1480,height:940})
await click('[data-level=conditional]');await wait('.where [data-locate="589"]')
await click('[data-view=lean]');await wait('#proof pre')
console.log('Lean', (await p.locator('#proof pre').first().innerText()).slice(0,90))
await click('.verdict [data-review]');await p.fill('[name=reviewer]','Fixture');await p.fill('textarea','Assumed formula');await p.selectOption('[name=status]','Partial correspondence');await click('#form button')
await wait('.verdict:has-text("Partial correspondence")')
await p.evaluate(id=>document.querySelector('#witness [data-witness="'+id+'"]')?.click(),'590');await wait('.where [data-locate="590"]')
assert.match(await p.locator('.verdict').innerText(),/Nobody has judged/)
await p.locator('[data-level=conditional]').first().evaluate(el=>getSelection().selectAllChildren(el))
await click('#inspect');await wait('#modal [data-locate="589"]');console.log('selection',await p.locator('#modalTitle').innerText())
await click('#modal [data-locate="589"]');await wait('.verdict:has-text("Partial correspondence")')
await p.locator('.proof p').first().evaluate(el=>getSelection().selectAllChildren(el));await click('#inspect');await wait('#modal:has-text("No inline link")');await click('#close')
await click('#coverage');await wait('#coverage[aria-pressed=false]');await click('#coverage')
await click('[data-mode=article]');await wait('main[data-mode=article]');await click('[data-level=conditional]');await wait('#modal [data-locate="589"]');await click('#modal [data-locate="589"]');await wait('main[data-mode=lean]')
await p.setViewportSize({width:390,height:844});await delay();assert.equal(await p.evaluate(()=>document.body.scrollWidth),390)
await p.goto('http://127.0.0.1:8766/#book=1&claim=14');await wait('#reader[data-key="1-14"]');await click('#panels [data-panel=evidence]');await click('.where [data-locate]');await wait('#modal mark');console.log('fallback',await p.locator('#modal mark').innerText().then(x=>x.slice(0,80)))
 assert.deepEqual(errors,[])
 }finally{await b.close()}
}
test().catch(err=>{console.error(err);process.exitCode=1})
