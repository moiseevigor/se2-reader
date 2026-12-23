// "References" in the proof pyramid: off changes nothing; on, every drawn link is in references.json, a fact opens its card, and the card leads both ways.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const base='http://127.0.0.1:8766/'
const {works,facts,count}=require('./public/references.json'),books=require('./public/books.json')

function data(){
 const src=facts.filter(f=>f.kind==='source'),ids=new Set(facts.map(f=>f.id))
 assert.equal(ids.size,facts.length)
 for(const f of facts){assert.match('F:'+f.id,/^[\w:.-]{1,80}$/);assert(f.uses.length)}
 for(const f of src){
  assert(works[f.work].title);assert(!f.says||f.read,f.id+' says something nobody read')
  for(const u of f.uses){
   const line=require('fs').readFileSync(__dirname+'/public/'+books[u.book].file,'utf8').split('\n')[u.line-1]
   assert(line.includes('\\cite'),f.id+' line '+u.line);assert(!/\\[a-z]|\$/.test(u.quote.replace(/<[^>]*>/g,'')),u.quote)
  }
 }
 console.log('data: '+src.length+' cited facts, '+src.filter(f=>f.says).length+' restated, '+count.loose+' of '+count.citations+' citations in no statement')
}
async function open(browser,options,hash){
 const context=await browser.newContext({reducedMotion:'reduce',...options}),page=await context.newPage(),problems=[],asked=[]
 page.setDefaultTimeout(8000)
 await page.addInitScript(()=>{window.sent=[];window.bistro={send:(type,body)=>window.sent.push([type,body])}})
 page.on('pageerror',e=>problems.push(String(e)));page.on('request',r=>asked.push(r.url()))
 await page.goto(base+'#'+hash);await page.waitForFunction(()=>document.querySelector('#reader h1'))
 return {page,problems,asked,close:()=>context.close()}
}
const spots=(page,start)=>page.evaluate(start=>{
 const c=document.querySelector('#graph'),t=document.querySelector('#tip'),r=c.getBoundingClientRect(),out={}
 for(let y=60;y<r.height-60;y+=4)for(let x=10;x<r.width-10;x+=4){
  c.dispatchEvent(new PointerEvent('pointermove',{clientX:r.x+x,clientY:r.y+y,bubbles:true}))
  if(!t.hidden&&t.textContent.startsWith(start))out[t.textContent]??=[r.x+x,r.y+y]
 }
 return out
},start)
async function desktop(browser){
 const {page,problems,asked,close}=await open(browser,{viewport:{width:1440,height:860}},'book=0&claim=3&explore=2')
 await page.locator('#branch li.l2.focus').waitFor()
 // Off: no fact, no file, no trace in the address.
 assert.deepEqual(await spots(page,'Outside fact'),{});assert(!asked.some(u=>u.endsWith('references.json')))
 assert(!await page.evaluate(()=>/refs|fact/.test(location.hash)));assert.equal(await page.locator('#branch .facts').count(),0)
 await page.click('#refs');await page.locator('#branch .facts').waitFor()
 assert.equal(await page.getAttribute('#refs','aria-pressed'),'true')
 const found=await spots(page,'Outside fact'),drawn=facts.filter(f=>f.kind==='source'&&f.uses.some(u=>u.book===0))
 for(const f of drawn)assert(Object.keys(found).some(k=>k.includes(f.place||'no place given')),f.id+' is not drawn')
 // A click shows the card and keeps the statement; so does a double-click.
 const [text,at]=Object.entries(found).find(([k])=>k.includes('Theorem 2.2'))
 assert.match(text,/used in 1 place · said by its source, not checked here/)
 await page.mouse.dblclick(...at);await page.locator('#branch .fact').waitFor()
 assert.match(await page.locator('#branch .fact').textContent(),/What the source says.*Read by an AI agent.*not yet confirmed by a person.*Not checked here.*3\.4/s)
 assert.equal(await page.evaluate(()=>new URLSearchParams(location.hash.slice(1)).get('claim')),'3')
 assert.deepEqual(await page.evaluate(()=>sent.filter(x=>x[0]==='open')),[])
 assert.equal(await page.locator('#branch [data-graph]').count(),0,'the facts are not in the knowledge graph yet')
 await page.goBack();await page.locator('#branch li.l2.focus').waitFor()
 // Without the picture: the list in the column, Enter, Escape.
 await page.locator('#branch .facts .row').first().focus();await page.keyboard.press('Enter');await page.locator('#branch .fact').waitFor()
 await page.keyboard.press('Escape');await page.locator('#branch li.l2.focus').waitFor()
 await page.fill('#branch input','cut time');await page.locator('#branch .facts .row').first().waitFor();await page.keyboard.press('Escape')
 // Off again is the reader as it was.
 await page.click('#refs');await page.waitForFunction(()=>!/refs|fact/.test(location.hash)&&!document.querySelector('#branch .facts'))
 // From the small tree the button opens the large view, and Close leaves no trace of the facts.
 await page.click('#expand');await page.locator('#outline').waitFor()
 await page.click('#refs');await page.locator('#branch .facts').waitFor()
 await page.click('#expand');await page.locator('#outline').waitFor()
 assert(!await page.evaluate(()=>/refs|fact/.test(location.hash)));assert.deepEqual(await spots(page,'Outside fact'),{})
 assert.deepEqual(problems,[]);await close()
 console.log('desktop: '+drawn.length+' cited facts of Paper I on the ground ring')
}
// With the facts in the project's graph (factsInGraph), the card leads there.
async function linked(browser){
 const context=await browser.newContext(),page=await context.newPage()
 await page.addInitScript(()=>{window.sent=[];window.bistro={send:(type,body)=>window.sent.push([type,body])}})
 await page.route('**/atlas.config.json',r=>r.fulfill({json:{...require('./public/atlas.config.json'),factsInGraph:true}}))
 await page.goto(base+'#book=0&claim=3&explore=2&refs=1&fact=Sachkov2010Conjugate.theorem-2.2');await page.click('#branch [data-graph]')
 assert.deepEqual(await page.evaluate(()=>sent.at(-1)),['open',{kind:'node',id:'F:Sachkov2010Conjugate.theorem-2.2'}])
 await page.unroute('**/atlas.config.json');await page.route('**/atlas.config.json',r=>r.fulfill({json:{...require('./public/atlas.config.json'),references:undefined}}))
 await page.reload();await page.waitForFunction(()=>document.querySelector('#reader h1'))
 assert(!await page.locator('#refs').isVisible());assert.equal(await page.locator('#branch .facts').count(),0)
 await context.close()
}
async function phone(browser){
 const {page,problems,close}=await open(browser,{viewport:{width:375,height:812},hasTouch:true},'book=0&claim=3&refs=1&fact=Sachkov2010Conjugate.theorem-2.2&explore=2')
 await page.tap('#panels [data-panel=map]');await page.locator('#branch .fact').waitFor()
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),375)
 if(process.env.SHOT)await page.screenshot({path:process.env.SHOT+'/phone.png'})
 for(const id of ['refs','flat','edges']){const b=await page.locator('#'+id).boundingBox();assert(b.x>=0&&b.x+b.width<=375,id+' is cut off')}
 const low=await page.evaluate(()=>{const c=document.querySelector('#graph'),r=devicePixelRatio,top=document.querySelector('.control').offsetTop,d=c.getContext('2d').getImageData(0,top*r,c.width,c.height-top*r).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i+3]>100&&d[i]>200&&d[i+1]<190)n++;return n})
 assert.equal(low,0,'the buttons cover the outside facts')
 assert.deepEqual(problems,[]);await close();console.log('phone: the card, no sideways scroll')
}
async function broken(browser){      // a wrong address must not break the page
 const {page,problems,close}=await open(browser,{viewport:{width:1280,height:800}},'book=1&claim=3&refs=1&fact=nothing.here&explore=2')
 await page.locator('#branch li.l2.focus').waitFor();assert.deepEqual(problems,[]);await close()
}
async function main(){
 data()
 const browser=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{await Promise.all([desktop(browser),linked(browser),phone(browser),broken(browser)])}finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
