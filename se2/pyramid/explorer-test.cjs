// The proof pyramid's explorer: its link lists against the raw data, then the page itself on desktop and phone.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const books=require('./public/books.json'),terms=require('./public/atlas.json')
const base='http://127.0.0.1:8766/'

async function links(){
 globalThis.window??={addEventListener(){}}
 const {relations}=await import('./public/explorer.js')
 const rel=relations(books,terms)
 let lean=0,cited=0,through=0,both=0,named=0
 terms.forEach((t,i)=>{
  const found=rel.lean(i,'rests',false).found
  lean+=found.length
  for(const j of found)assert(rel.lean(j,'supports',false).found.includes(i))
 })
 assert.equal(lean,3180)
 rel.all.forEach((list,b)=>list.forEach((c,j)=>{
  const near=rel.statement(b,j,'rests',false)
  named+=near.named.length
  for(const [key,kind] of near.out){
   cited+=!!kind.paper;through+=!!kind.lean;both+=!!(kind.paper&&kind.lean)
   const [x,y]=key.split(',').map(Number)
   assert(rel.statement(x,y,'supports',false).out.has(b+','+j),'one-way link')
  }
  for(const k of near.named)assert(rel.statement(b,k,'supports',false).named.includes(j))
  const far=rel.statement(b,j,'rests',true).out
  assert(!far.has(b+','+j));for(const key of near.out.keys())assert(far.has(key))
 }))
 assert.equal(cited,125);assert.equal(through,403);assert.equal(both,49)
 const at=id=>books[1].claims.findIndex(c=>c.id===id),conj=at('conj:two-maxima'),cor=at('cor:incidence')
 assert.deepEqual(rel.statement(1,cor,'rests',false).out.get('1,'+conj),{assumed:true})
 assert(rel.statement(1,conj,'supports',false).out.get('1,'+cor).assumed)
 console.log('links: '+lean+' Lean, '+cited+' cited, '+through+' pairs through Lean, '+both+' in both, '+named+' only named')
}

async function open(browser,options,hash){
 const context=await browser.newContext({reducedMotion:'reduce',...options}),page=await context.newPage()
 page.setDefaultTimeout(8000)
 const problems=[]
 page.on('pageerror',e=>problems.push(String(e)))
 page.on('request',r=>{if(!r.url().startsWith(base)&&!/^(data|blob):/.test(r.url()))problems.push('outside request '+r.url())})
 await page.goto(base+'#'+hash)
 return {page,problems,close:()=>context.close()}
}
const title=(page,text)=>page.waitForFunction(t=>document.querySelector('#reader h1')?.textContent===t,text)
const focus=(page,level)=>page.locator('#branch li.l'+level+'.focus').waitFor()

async function desktop(browser){
 const {page,problems,close}=await open(browser,{viewport:{width:1600,height:900}},'book=0&claim=0&mode=geometry')
 await title(page,'Identities')
 // The small tree: a click chooses and opens nothing, the wheel does not zoom, and no label leaves its button.
 const find=(start,step=4)=>page.evaluate(([start,step])=>{
  const c=document.querySelector('#graph'),t=document.querySelector('#tip'),r=c.getBoundingClientRect()
  for(let y=50;y<r.height-60;y+=step)for(let x=10;x<r.width-10;x+=step){
   c.dispatchEvent(new PointerEvent('pointermove',{clientX:r.x+x,clientY:r.y+y,bubbles:true}))
   if(!t.hidden&&t.textContent.startsWith(start))return [r.x+x,r.y+y]
  }
 },[start,step])
 const small=await find('Statement · 3.4');assert(small,'3.4 is not in the small tree')
 await page.mouse.dblclick(...small);await title(page,'Exact first conjugate time')
 assert(!await page.locator('#branch').isVisible());assert(await page.locator('#outline').isVisible())
 const view=()=>page.evaluate(()=>document.querySelector('#graph').toDataURL())
 await page.mouse.move(5,5);const still=await view();await page.mouse.move(small[0],small[1]);await page.mouse.wheel(0,-300)
 await page.mouse.move(5,5);await page.waitForTimeout(100);assert.equal(await view(),still,'the wheel moved the small tree')
 for(const width of [961,1024,1158,1600]){
  await page.setViewportSize({width,height:900})
  const out=await page.evaluate(()=>[...document.querySelectorAll('#space button')].filter(b=>b.offsetWidth&&(b.scrollWidth>b.clientWidth||b.getBoundingClientRect().right>document.querySelector('#space').getBoundingClientRect().right)).map(b=>b.id))
  assert.deepEqual(out,[],'labels at '+width)
 }
 await page.evaluate(()=>{location.hash='book=0&claim=0&mode=geometry'});await title(page,'Identities')
 await page.click('#expand');await focus(page,2)
 assert(await page.locator('#reading').isVisible())
 // Every Lean result of Paper I brings the article to its own marked passage, in view.
 let landed=0
 for(const [j,c] of books[0].claims.entries()){
  await page.evaluate(h=>{location.hash=h},'book=0&claim='+j+'&mode=geometry&explore=2')
  await title(page,c.title);await focus(page,2)
  for(const id of c.ids){
   const more=page.locator('#branch [data-more=kids]')
   if(await more.count())await more.click()
   await page.locator('#branch [data-go="3,0,'+j+','+id+'"]').last().click();await focus(page,3)
   const mark=await page.waitForFunction(k=>[...document.querySelectorAll('#reader .landed')].find(x=>x.dataset.links?.split(',').includes(k)),String(id))
   assert(await mark.evaluate(x=>{const a=x.getBoundingClientRect(),b=document.querySelector('#reader').getBoundingClientRect();return a.top>=b.top&&a.top<b.bottom}))
   landed++
   await page.click('#branch .l2 .name');await focus(page,2)
  }
 }
 assert.equal(landed,52)
 // The two states stay on two lines, and a visitor's own verdict is named as theirs.
 await page.click('#branch .l3 .name');await focus(page,3)
 await page.getByText('Compiled, no admitted step').waitFor()
 assert(await page.getByText('Not judged in this browser').isVisible())
 // Keyboard, with focus kept and the move announced; Back; Escape.
 await page.evaluate(()=>{location.hash='book=0&claim=0&mode=geometry&explore=2'});await title(page,'Identities');await focus(page,2)
 await page.focus('#branch .focus .name');await page.keyboard.press('ArrowRight');await title(page,'Riccati slope bound')
 assert(await page.evaluate(()=>document.activeElement.matches('#branch .focus .name')))
 assert.match(await page.locator('#branch .says').textContent(),/^Statement: Riccati/)
 await page.keyboard.press('ArrowUp');await focus(page,1)
 await page.goBack();await focus(page,2)
 // A point in the tree is a click too.
 const spot=await page.evaluate(()=>{
  const c=document.querySelector('#graph'),t=document.querySelector('#tip'),r=c.getBoundingClientRect()
  for(let y=80;y<r.height-70;y+=5)for(let x=20;x<r.width-20;x+=5){
   c.dispatchEvent(new PointerEvent('pointermove',{clientX:r.x+x,clientY:r.y+y,bubbles:true}))
   if(!t.hidden&&t.textContent.startsWith('Statement · 4.1'))return [r.x+x,r.y+y]
  }
 })
 assert(spot,'4.1 is not in the tree');await page.mouse.click(...spot);await title(page,'Conjugate times in every cell')
 // One click kept the explorer open; From above works; a double-click is only a click, and the button closes.
 assert(await page.locator('#branch').isVisible())
 assert.equal(await page.getAttribute('#flat','aria-pressed'),'true')      // the view it opens in
 await page.click('#flat');assert.equal(await page.getAttribute('#flat','aria-pressed'),'false');await page.click('#flat')
 const lean=await page.evaluate(()=>{
  const c=document.querySelector('#graph'),t=document.querySelector('#tip'),r=c.getBoundingClientRect()
  for(let y=80;y<r.height-70;y+=4)for(let x=20;x<r.width-20;x+=4){
   c.dispatchEvent(new PointerEvent('pointermove',{clientX:r.x+x,clientY:r.y+y,bubbles:true}))
   if(!t.hidden&&t.textContent.startsWith('Lean · '))return [r.x+x,r.y+y]
  }
 })
 await page.mouse.click(...lean);await focus(page,3)
 await page.waitForFunction(()=>/theorem|lemma/.test(document.querySelector('#branch [data-lean]')?.textContent))
 const chosen=await page.locator('#branch .l3 code').first().textContent()
 await page.waitForTimeout(500);await page.mouse.dblclick(...lean);await page.waitForTimeout(200)
 assert(await page.locator('#branch').isVisible());await page.click('#reset')
 assert.equal(await page.getAttribute('#flat','aria-pressed'),'true')
 await page.click('#expand');await page.locator('#outline').waitFor()
 assert(!await page.locator('#branch').isVisible())
 assert.equal(await page.evaluate(()=>fetch('atlas.json').then(r=>r.json()).then(t=>t[+new URLSearchParams(location.hash.slice(1)).get('id')].name.split('.').at(-1))),chosen)
 await page.click('#expand');await focus(page,2)
 // The corollary shows the conjecture it assumes.
 await page.fill('#branch input','10.24');await page.locator('#branch .row',{hasText:'Conditional on the conjecture'}).click()
 await title(page,'Sheet intersections under the two-maxima conjecture')
 await page.locator('#branch .rests .row',{hasText:'assumed, not proved'}).filter({hasText:'Two maxima'}).waitFor()
 await page.focus('#branch .focus .name');await page.keyboard.press('Escape')
 await page.locator('#outline').waitFor();assert(!await page.locator('#branch').isVisible())
 assert.deepEqual(problems,[]);await close()
 console.log('desktop: '+landed+' Lean results land on their passage')
}

async function phone(browser){
 const {page,problems,close}=await open(browser,{viewport:{width:375,height:812},hasTouch:true},'book=0&claim=0&mode=geometry')
 await title(page,'Identities')
 await page.tap('#panels [data-panel=map]');await focus(page,2)
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),375)
 await page.tap('#branch .l3 .name');await focus(page,3);await page.tap('#branch .read')
 await page.locator('#reader .landed[data-links]').first().waitFor()
 assert.deepEqual(problems,[]);await close()
 console.log('phone: tap, read, no sideways scroll')
}

// At every window size the tree and the text are both on screen, and the page itself does not scroll.
async function sizes(browser){
 const list=[[961,800],[1024,768],[1100,800],[1250,800],[1251,800],[1280,720],[1600,900],[768,1024],[375,751]]
 for(const [width,height] of list){
  const {page,problems,close}=await open(browser,{viewport:{width,height}},'book=0&claim=3&mode=geometry')
  await title(page,'Exact first conjugate time')
  await page.click(width>960?'#expand':'#panels [data-panel=map]')
  await page.locator('#branch li.focus').waitFor({state:'attached'})
  // Two frames, so that the canvas has answered its new size.
  const at=await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
   const box=s=>document.querySelector(s).getBoundingClientRect(),tree=box('#space'),text=box('#branch')
   done({over:document.documentElement.scrollHeight-innerHeight,tree:tree.height,text:text.height,bottom:Math.max(tree.bottom,text.bottom)-innerHeight})
  }))))
  assert(at.over<=0&&at.bottom<=1&&at.tree>=200&&at.text>=200,width+'x'+height+' '+JSON.stringify(at))
  assert.deepEqual(problems,[]);await close()
 }
 console.log('sizes: tree and text on screen in '+list.length+' windows')
}

async function main(){
 await links()
 const browser=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 try{await Promise.all([desktop(browser),phone(browser),sizes(browser)])}finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1})
