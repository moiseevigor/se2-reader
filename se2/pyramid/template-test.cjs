// The shared reader (template.json) with another project's data: one manuscript, no guides, one statement without Lean.
// Only template files and data are served, so a reader file that still needs a file of the SE(2) project fails here.
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path')
const {chromium}=require('playwright')
const dir=path.join(__dirname,'public'),template=new Set(require(path.join(fs.realpathSync(dir),'../template.json')).files)
const read=name=>JSON.parse(fs.readFileSync(path.join(dir,name)))
const full=read('atlas.config.json'),book=read('books.json')[2],terms=read('atlas.json'),editions=read('read/editions.json')
const BARE=1
book.claims[BARE].ids=[]
const config={schema:'ProofAtlas/2',name:'Example',key:'example',story:[{...full.story[2],title:'An example & more'}],tour:[[0,0],[0,BARE]]}
const mine={}
book.claims.concat(book.passages).forEach((c,j)=>{
 const e=editions['2-'+j]
 if(e)mine['0-'+j]={...e,links:c.ids}
})
mine[book.file]=editions[book.file]
const made={'atlas.config.json':config,'books.json':[book],'read/editions.json':mine}
const asked=new Set()
const types={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json'}
const server=http.createServer((req,res)=>{
 const name=decodeURIComponent(new URL(req.url,'http://x').pathname).slice(1)||'index.html'
 asked.add(name)
 const type={'Content-Type':types[path.extname(name)]||'application/octet-stream'}
 if(made[name]){res.writeHead(200,type);return res.end(JSON.stringify(made[name]))}
 const file=path.join(dir,name.replace(/^read\/0-/,'read/2-'))
 const data=/^(terms|lean|read)\//.test(name)||['atlas.json','axioms.json',book.file,book.file.replace('.tex','.pdf')].includes(name)
 if(!(template.has(name)||data)||!fs.existsSync(file)){res.writeHead(404);return res.end()}
 res.writeHead(200,type);fs.createReadStream(file).pipe(res)
})
;(async()=>{
 await new Promise(done=>server.listen(0,'127.0.0.1',done))
 const base='http://127.0.0.1:'+server.address().port+'/'
 const browser=await chromium.launch(process.env.CHROME?{channel:'chrome'}:{})
 const page=await browser.newPage({viewport:{width:1400,height:900}}),problems=[]
 page.on('pageerror',e=>problems.push(e.message))
 page.on('response',r=>{if(r.status()>=400)problems.push(r.status()+' '+r.url())})
 page.setDefaultTimeout(10000)
 const go=async(hash,key)=>{
  await page.goto(base+'#'+hash)
  await page.waitForFunction(k=>document.querySelector('#reader').dataset.key===k,key)
 }
 await go('book=0&claim=0&mode=lean','0-0')
 assert.equal(await page.title(),'Example · Proof Atlas')
 assert.equal(await page.textContent('.division'),'Example')
 assert.equal(await page.textContent('#book option'),'An example & more')
 await page.waitForSelector('#proof .tabs')
 assert.match(await page.textContent('#referenceStatus'),/matched/)
 assert.match(await page.textContent('.technical .axioms summary'),/listed/)
 for(const view of ['lean','tree']){
  await go('book=0&claim=0&id='+book.claims[0].ids[0]+'&mode=lean&view='+view,'0-0')
  await page.waitForFunction(v=>document.querySelector('#proof .tabs .active')?.dataset.view===v,view)
 }
 await page.waitForSelector('#finder button')
 // Beside the article, the right side repeats neither the statement's title nor its idea, and names the chosen result once. The map opens from above.
 await go('book=0&claim=0&mode=geometry','0-0');await page.waitForSelector('#proof[data-ready]')
 const said=await page.innerText('#evidence'),head=await page.innerText('#proof h3')
 assert(!said.includes(book.claims[0].title)||head.includes(book.claims[0].title));assert(!said.includes(await page.innerText('#reader .guide')))
 assert.equal(said.split(head).length,2)
 assert.equal(await page.getAttribute('#flat','aria-pressed'),'true')
 await go('book=0&claim='+BARE+'&mode=lean','0-'+BARE)
 assert.match(await page.textContent('#content'),/No Lean theorem is linked/)
 assert.match(await page.textContent('#reader .legend'),/No Lean theorem linked/)
 await go('book=0&claim='+BARE+'&mode=article','0-'+BARE)
 assert.match(await page.textContent('#reader h1'),/./)
 await go('book=0&claim='+BARE+'&mode=geometry','0-'+BARE)
 await page.click('#outline [data-intro]')
 assert.match(await page.textContent('#modal'),/Sections/)
 assert.doesNotMatch(await page.textContent('#modal'),/Other arguments|SE\(2\)/)
 await page.keyboard.press('Escape')
 // A review is found again after a reload, under this project's own name.
 await go('book=0&claim=0&mode=lean','0-0')
 await page.waitForSelector('#proof .tabs')
 await page.click('#review')
 assert.equal(await page.locator('#modal a[href="review-comparison.html"]').count(),0)
 await page.fill('[name=reviewer]','Ada');await page.selectOption('[name=status]','Disputed');await page.fill('[name=reason]','Test')
 await page.click('#form .primary')
 assert(await page.evaluate(()=>Object.keys(localStorage).every(k=>k.startsWith('atlas-example-v1/'))))
 await page.reload();await page.waitForSelector('#proof .tabs')
 assert.match(await page.textContent('#proof'),/Disputed · Ada/)
 await go('book=0&claim=0&mode=geometry&explore=2','0-0')
 await page.waitForSelector('#branch .walk button')
 await page.goto(base+'#book=0&claim=0&mode=article&format=pdf')
 await page.waitForSelector('#paper canvas')
 assert.deepEqual(problems,[])
 // Without a PDF or Lean, nothing leads to them.
 made['atlas.config.json']={...config,pdf:false}
 await page.goto(base+'?bare#book=0&claim='+BARE+'&mode=lean&format=pdf')
 await page.waitForSelector('#reader .prose')
 assert.equal(await page.locator('#format:visible,#pdf:visible,[data-written]:visible').count(),0)
 assert.equal(await page.getByText('See Lean evidence').count(),0)
 // Data that is not in the published form says so.
 made['atlas.config.json']={story:[]}
 await page.goto(base+'?again');await page.waitForFunction(()=>document.querySelector('#reader').textContent.includes('ProofAtlas/2'))
 const unused=[...template].filter(f=>!asked.has(f)&&!/^fonts\/|LICENSE|^guides/.test(f))
 assert.deepEqual(unused,[],'listed in template.json but never loaded')
 await browser.close();server.close()
 console.log('one shared reader, another project\'s data: '+template.size+' files, passed')
})().catch(error=>{console.error(error);process.exit(1)})
