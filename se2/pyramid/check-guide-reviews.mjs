import {stepGuides,stepTargets} from './public/step-reviews.js'
import {validateReviews,compareReviews,key} from './public/review-comparison.js'
import {links as clocks} from './public/clock-gap.js'
import {evidence as windings} from './public/winding.js'
import {stops as incidence} from './public/incidence-path.js'
import {steps as fold,pins as foldPins} from './public/fold-sign.js'
import assert from 'node:assert/strict'
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {pathToFileURL} from 'node:url'
import {steps as branches,packets as branchPackets} from './public/branches.js'
import {steps as extrema,packets as endpointPackets} from './public/extrema.js'
import {steps as roots} from './public/roots.js'
import {steps as continuity} from './public/continuity.js'

const file=path=>read(new URL('public/'+path,import.meta.url))
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const manuscript=digest(file('conjugate_times_se2.tex'))
assert.equal(manuscript,'69d016b9c5f96c98ac0fc534838f99af7d8c05095c53c8a3a1a5dfbd0b2f694d')
const lines=file('conjugate_times_se2.tex').toString().split('\n')
const excerpts={
 root:lines.slice(482,485).join(' ').split(';')[0].replace(/^.*?the equation/,'the equation'),
 time:'hence $ '+lines[486].trim()+' $',
 continuity:lines[488].slice(0,-1),
 branches:lines[489]+' '+lines[490].split('.  Moreover')[0],
 extrema:'Moreover '+lines.slice(490,493).join(' ').split('Moreover ')[1].split(';')[0]
}
function packet(id,sha){
 const bytes=gunzipSync(file('terms/'+id+'.gz'))
 assert.equal(digest(bytes),sha)
 return {data:JSON.parse(bytes),sha}
}
const bundle=packet('first-roots','1563f1ed6866a846125ce3f96ec60ee98c77ce940c0eb18c5848c8f0c24e5f6f')
const scaled=packet('continuous-scaled','21d7366827540bfdf4cf0bd983ecaee28b496ee4b73fffb282a01720481374d9')
const turns=packet(590,'281f89b537e86cf73fdd6f57d0d2a2808e676ebe651cbca97a28bbf6fd4e4081')

// Expand every occurrence in port order, independently of the browser's rank lookup.
const fields=[[],[],[],[],[],['fn','arg'],['domain','body'],['domain','body'],['type','value','body'],[],['expr'],['expr']]
function paths(z,reference){
 const found=[]
 function walk(n,path){
  const k=z.kind[n]
  if(k===4&&z.payloads[n].name===reference)found.push(path)
  assert.equal(z.children[n].length,fields[k].length)
  z.children[n].forEach((child,i)=>walk(child,path+'/'+fields[k][i]))
 }
 walk(z.value,'value')
 return found
}

const targets=new Map()
for(const [guide,steps] of Object.entries({roots,continuity})){
 for(const [i,[title,explanation,links]] of steps.entries()){
  const scalar=guide==='roots'
  const clause=scalar?([3,4].includes(i)?'time':'root'):'continuity'
  const {data,sha}=scalar?bundle:i===4?turns:scaled
  for(const [j,link] of links.entries()){
   const [label,source,reference,rank=1,count=1]=scalar?link:
    [link[0],data.name,link[1],link[2],link[1]==='isClosed_le'?2:1]
   const z=scalar?data[source]:data
   assert.equal(z.name,source)
   const matches=paths(z,reference)
   assert.equal(matches.length,count)
   const position=i+','+j,path=matches[rank-1]
   assert(path)
   targets.set(guide+'/'+position,{guide,position,manuscript,claim:'thm:first',clause,
    excerpt:excerpts[clause],title,explanation,label,declaration:z.name,reference,path,
    scope:scalar?'Bundle':'Packet',sha})
  }
 }
}
assert.equal(targets.size,29)
const endpoints=packet('extrema','e20597e916203c7f8f6f34acea5e5536230ec3d70bc49d4ae5601d56b7dbc008')
const index=JSON.parse(file('atlas.json'))
function packetTargets(guide,steps,packets){
 for(const [i,[title,explanation,links]] of steps.entries()){
  const [id,sha,declaration]=packets[i]
  const bundled=id==='extrema'
  const z=bundled?endpoints.data[declaration]:packet(id,index[id].sha).data
  assert.equal(z.name,declaration)
  assert.equal(sha,bundled?endpoints.sha:index[id].sha)
  for(const [j,[label,reference,rank=1,count=1]] of links.entries()){
   const matches=paths(z,reference)
   assert.equal(matches.length,count)
   const position=i+','+j,path=matches[rank-1]
   assert(path)
   targets.set(guide+'/'+position,{guide,position,manuscript,claim:'thm:first',clause:guide,
    excerpt:excerpts[guide],title,explanation,label,declaration,reference,path,scope:bundled?'Bundle':'Packet',sha})
  }
 }
}
packetTargets('extrema',extrema,endpointPackets)
assert.equal(targets.size,45)
// Each endpoint equivalence and cancellation must occupy the same Iff.trans application.
for(const [cancel,endpoint,side] of [[1,2,'lower'],[3,4,'upper']]){
 const use=targets.get('extrema/3,'+cancel)
 const lemma=targets.get('extrema/3,'+endpoint)
 assert.equal(lemma.reference,'JacobiFull.firstRoot_'+side+'_iff')
 assert.equal(use.reference,"mul_right_inj'")
 assert.match(lemma.path,/\/arg\/fn\/fn$/)
 const base=lemma.path.slice(0,-'/arg/fn/fn'.length)
 assert(use.path.startsWith(base+'/fn/arg/'))
 assert(paths(packet(592,index[592].sha).data,'Iff.trans').includes(base+'/fn/fn/fn/fn/fn'))
}

packetTargets('branches',branches,branchPackets)
assert.equal(targets.size,59)
// The sign is in the argument supplied to the reverse implication.
// Locate the eliminator and witness independently of the browser occurrence ranks.
const pair=packet(596,index[596].sha).data
for(const [position,sign] of [['1,0',null],['2,0','Or.inl'],['2,1','Or.inr']]){
 const use=targets.get('branches/'+position)
 assert.equal(use.reference,'JacobiFull.first_branch_inverse')
 const suffix='/fn/arg/fn/fn/fn/fn'
 assert(use.path.endsWith(suffix))
 const base=use.path.slice(0,-suffix.length)
 assert(paths(pair,sign?'Iff.mpr':'Iff.mp').includes(base+'/fn/fn/fn/fn'))
 if(sign){
  assert(paths(pair,'Exists.intro').includes(base+'/arg/fn/fn/fn/fn'))
  assert(paths(pair,sign).includes(base+'/arg/arg/fn/fn/fn'))
 }
}

// Rebuild the Paper II targets independently of the browser's binder lookup.
const foldText=file('first_caustic_se2.tex')
const foldEdition=digest(foldText)
assert.equal(foldEdition,'e9065a352b303960117241373817571653b7a00011860aa3004d1e1c8b164405')
const foldLines=foldText.toString().split('\n')
const excerpt=foldLines.slice(451,455).join('\n')+'\n…\n'+foldLines.slice(481,492).join('\n')
for(const [i,[title,explanation,links]] of fold.entries()){
 for(const [j,[label,id,reference,rank=1,count=1]] of links.entries()){
  const {data:z,sha}=packet(id,foldPins[id])
  assert.equal(z.name,index[id].name)
  assert.equal(sha,index[id].sha)
  let matches=paths(z,reference)
  if(reference==='And.left'){
   // The projected pair must be the immediate argument of this projection.
   const pairUses=paths(z,'JacobiConcrete.open_and_edge_Q_positive')
   matches=matches.filter(path=>path.endsWith('/value/fn/fn/fn/fn/fn')&&
    pairUses.includes(path.slice(0,-'/fn/fn/fn'.length)+'/arg/fn/fn'))
  }
  assert.equal(matches.length,count)
  const position=i+','+j,path=matches[rank-1]
  assert(path)
  if(id===717){
   assert.equal(path,rank===1?index[id].path:'value'+index[id].links.value[716])
   assert(path.startsWith('value/body/body/body/body/'+(rank===1?'fn/arg/':'arg/')))
  }
  targets.set('foldSign/'+position,{guide:'foldSign',position,manuscript:foldEdition,
   claim:'thm:fold',clause:'fold-sign',excerpt,title,explanation,label,declaration:z.name,
   reference,path,scope:'Packet',sha})
 }
}
assert.equal(targets.size,68)

// Follow the outer lambdas, then visit both siblings of each application.
// Only a body introduces a new binder. Equal variable indices alone do not
// identify a use of the selected assumption.
const paper=JSON.parse(file('books.json'))[1]
assert.equal(paper.sha,foldEdition)
for(const [i,stop] of incidence.entries()){
 const {data:z,sha}=packet(stop.id,stop.sha)
 const term=index[stop.id],claim=paper.claims[i+31]
 assert.equal(term.name,z.name)
 assert.equal(term.sha,sha)
 assert.equal(term.claim,stop.claim)
 assert.equal(claim.id,stop.claim)
 assert(claim.ids.includes(stop.id))
 const excerpt=foldLines.slice(term.at-1,term.at-1+term.quote.split('\n').length).join('\n')
 assert.equal(excerpt,term.quote)
 let root=z.value,binder='value'
 while(z.kind[root]===6&&z.payloads[root].binderName!==stop.name){
  root=z.children[root][1]
  binder+='/body'
 }
 assert.equal(z.kind[root],6)
 assert.equal(z.payloads[root].binderName,stop.name)
 assert.equal(binder,'value'+'/body'.repeat(stop.depth))
 const uses=[]
 function walk(node,path,depth){
  const k=z.kind[node]
  if(k===0&&z.payloads[node].index===depth)uses.push({node,path})
  assert.equal(z.children[node].length,fields[k].length)
  z.children[node].forEach((child,j)=>{
   const field=fields[k][j]
   walk(child,path+'/'+field,depth+Number(field==='body'))
  })
 }
 walk(z.children[root][1],binder+'/body',0)
 assert.equal(uses.length,stop.uses.length)
 for(const [j,[label,reason]] of stop.uses.entries()){
  const position=stop.claim+'/'+(j+1)
  targets.set('incidence/'+position,{guide:'incidence',position,claim:stop.claim,
   label:claim.number+' · '+label,explanation:stop.role+' '+reason,
   reference:stop.name,declaration:z.name,sha,manuscript:foldEdition,
   scope:'Packet',clause:'incidence',title:stop.title,line:term.at,excerpt,binder,...uses[j]})
 }
}
assert.equal(targets.size,74)

// Reconstruct Paper III positions from the manuscript and archived packets.
const source=file('inversion_counts_se2.tex')
const edition=digest(source),inversion=JSON.parse(file('books.json'))[2]
assert.equal(edition,'a0024f75503afecda69ac4287fd079f62bf2a2289237240174026bff6269c4e3')
assert.equal(inversion.sha,edition)
const ids=[1085,1082,1081,1227,1232,1226,752,749,751,750]
const rows=ids.map(id=>{
 const t=index[id]
 return [id,t.name,t.sha,t.claim,t.dep,t.path,t.at,t.quote]
})
assert.equal(digest(JSON.stringify(rows)),'c364b3d92a23a91a85b80b47d4e7fb39a5e558b750b9b5dcb51c54ec0241141e')
function inversionTarget(guide,position,j,id,label,explanation,variable){
 assert(ids.includes(id))
 const claim=inversion.claims[j],t=index[id],{data:z,sha}=packet(id,t.sha)
 assert.equal(t.name,z.name)
 assert.equal(claim.id,t.claim)
 assert(claim.ids.includes(id))
 const excerpt=source.toString().split('\n').slice(t.at-1,t.at-1+t.quote.split('\n').length).join('\n')
 assert.equal(excerpt,t.quote)
 let path=t.path,reference=t.dep
 if(variable){
  reference='birth'
  const matches=[]
  function visit(n,route,scope){
   const kind=z.kind[n]
   if(kind===0&&scope[z.payloads[n].index]===10)matches.push(route)
   if(kind===6&&scope.length===10&&route==='value'+'/body'.repeat(10))
    assert.equal(z.payloads[n].binderName,'birth')
   z.children[n].forEach((child,k)=>{
    const port=fields[kind][k]
    const outer=route==='value'+'/body'.repeat(10)&&kind===6?10:null
    visit(child,route+'/'+port,port==='body'?[outer,...scope]:scope)
   })
  }
  visit(z.value,'value',[])
  assert.deepEqual(matches,[variable])
  path=matches[0]
 }else assert(paths(z,reference).includes(path))
 targets.set(guide+'/'+position,{guide,position,manuscript:edition,claim:t.claim,
  label:'III · '+claim.number+' · '+label,explanation,reference,declaration:z.name,
  sha,scope:'Packet',line:t.at,excerpt,path})
}
for(const [i,[id,label,reason,variable]] of clocks.entries())
 inversionTarget('clock',String(i),45,id,label,reason,variable)
for(const [claim,id,,label,reason] of windings)
 inversionTarget('winding',String(id),claim,id,label,reason)
assert.equal(targets.size,85)
assert.equal(digest(JSON.stringify([...targets.values()])+'\n'),'d694399adb156b5031adf836866b8aeb6b3f3fb65d3b52345aa7ba842ddbb59c')
for(const {id,claim,guide,book} of stepGuides){
 const kernel=guide==='kernel'
 if(kernel){
  assert.equal(targets.size,110)
  assert.equal(digest(JSON.stringify([...targets.values()])+'\n'),'b13b8cf8208277a54087a7eb8a3737fc40ed04ce206bc4ce3d9caddd18b3cc0d')
 }
 const t=index[id],{data:z}=packet(id,t.sha)
 const steps=stepTargets(z,t,id,book===1?paper:inversion,claim,book===1?foldLines:source.toString().split('\n'))
 if(kernel){
  const heads=paths(z,'congrArg')
  assert.equal(heads.length,7)
  assert.deepEqual(steps.map(t=>t.path),heads.flatMap(head=>{
   const app=head.slice(0,-18)
   assert.equal(head,app+'/fn'.repeat(6))
   return [head,app,app+'/arg']
  }))
  assert.deepEqual(steps.filter((_,i)=>i%3===2).map(t=>t.reference),['Eq.trans','Eq.trans','Eq.trans','hu','hv','hξ','hk'])
 }
 if(guide==='pair'){
  assert.equal(digest(JSON.stringify([...targets.values()])+'\n'),'e89e5845b637f114319d36d8c045ef4f0a226b8f7c9b9e886b9b52702eb31fbc')
  const heads=paths(z,index[840].name)
  assert.equal(heads.length,3)
  assert.deepEqual(paths(z,index[1635].name),[steps[0].path])
  for(const [i,head] of heads.entries()){
   const call=steps[2+2*i],use=steps[3+2*i]
   assert.equal(call.path+'/fn'.repeat(14),head)
   assert.equal(use.path,call.path+'/fn'.repeat(5)+'/arg')
   assert.equal(use.binder,steps[1].path)
   assert.equal(use.reference,'mt')
  }
 }
 if(id===580){
  assert.equal(digest(JSON.stringify([...targets.values()])+'\n'),'762f2015598dcaab87cf2995937c173c234a40ee4b55fb9178496a015daec851')
  const [head]=paths(z,'JacobiConcrete.PhysicalFold.signed_first_sheet')
  const call=head.slice(0,-18)
  assert.equal(steps[2].path,head)
  assert.deepEqual(steps.slice(4).map(t=>[t.path,t.binder,t.reference]),[
   [call+'/fn/arg','value'+'/body'.repeat(6),'root'],
   [call+'/arg','value'+'/body'.repeat(7),'interior']])
 }
 if(id===580||id===581){
  for(const t of steps.filter(t=>!t.binder))assert.deepEqual(paths(z,t.reference),[t.path])
 }
 assert.equal(steps.length,id===580?6:id===581?1:kernel?21:id===1551?10:id===1203?7:8)
 assert.equal(new Set(steps.map(t=>t.path)).size,steps.length)
 for(const target of steps){
  const [root,...parts]=target.path.split('/')
  let node=z[root],route=root
  const binders=[]
  for(const part of parts){
   const slot=fields[z.kind[node]].indexOf(part)
   assert.ok(slot>=0)
   if(part==='body')binders.unshift(route)
   node=z.children[node][slot]
   route+='/'+part
  }
  assert.equal(node,target.node)
  if(z.kind[node]===0)assert.equal(target.binder,binders[z.payloads[node].index])
  else if(z.kind[node]===6)assert.equal(target.reference,z.payloads[node].binderName)
  else{
   while(z.kind[node]===5)node=z.children[node][0]
   assert.equal(z.payloads[node].name,target.reference)
  }
  targets.set(key(target),target)
 }
}
assert.equal(targets.size,146)

export function checkReviews(data){
 const reviews=validateReviews(data,targets)
 const results=new Map()
 for(const {target,status} of reviews){
  const k=key(target)
  if(!results.has(k))results.set(k,new Set())
  results.get(k).add(status)
 }
 return {records:reviews.length,positions:results.size,positionsWithDifferentVerdicts:[...results.values()].filter(s=>s.size>1).length}
}

const guideIndex=JSON.stringify([...targets.values()])+'\n'
const indexName='guide-index.json'
const writeIndex=process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url&&process.argv[2]==='--write-index'
if(writeIndex)write(new URL('public/'+indexName,import.meta.url),guideIndex)
assert.equal(digest(file(indexName)),digest(guideIndex),'Guide index differs from the reconstructed targets')

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 console.log('Reconstructed',targets.size,'guide positions')
 if(writeIndex)console.log(digest(guideIndex))
 else if(process.argv[3]){
  const [a,b]=process.argv.slice(2,4).map(f=>JSON.parse(read(f)))
  const {counts,repeated}=compareReviews(a,b,targets)
  console.log({counts,sharedReviewerLabel:repeated})
 }
 else if(process.argv[2])console.log(checkReviews(JSON.parse(read(process.argv[2]))))
 console.log('Structural check only. Reviewer identities, independence and judgments remain unverified.')
}
