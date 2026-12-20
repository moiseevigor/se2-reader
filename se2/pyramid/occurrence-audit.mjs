import {applicationSpine} from './public/call-inputs.js'
import {binderUses} from './public/locate.js'
import {occurrenceGroups} from './public/occurrence-groups.js'
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'

const file=name=>read(new URL('public/'+name,import.meta.url))
const sha=raw=>createHash('sha256').update(raw).digest('hex')
const raw=file('atlas.json')
assert.equal(sha(raw),'744528a185191325cae46e0bfd1a46d517c2305ca9267731226a0bdd52ba90cd')
const terms=JSON.parse(raw)

// Propagate prefix multiplicities down the graph. The first child of a
// lambda, forall or let is its type. Count each route under its own root.
function forward(z,root,name){
 const out=new Float64Array(z.kind.length),inside=new Float64Array(z.kind.length)
 const matches=[0,0]
 out[root]=1
 for(let i=root;i>=0;i--){
  if(!out[i]&&!inside[i])continue
  if(z.kind[i]===4&&z.payloads[i].name===name){
   matches[0]+=out[i]
   matches[1]+=inside[i]
  }
  for(const [j,c] of z.children[i].entries()){
   assert(c<i)
   if(!j&&[6,7,8].includes(z.kind[i]))inside[c]+=out[i]
   else out[c]+=out[i]
   inside[c]+=inside[i]
  }
 }
 assert(matches.every(Number.isSafeInteger))
 return matches
}
// A shared let appears both under a domain and as a separate argument.
const fixture=occurrenceGroups({
 value:4,type:1,kind:[4,4,8,7,5],children:[[],[],[0,0,1],[2,0],[3,2]],
 payloads:[{name:'T'},{name:'T.more'},{binderName:'a'},{binderName:'b'},{}]
},'T')
assert.equal(fixture.count('type',false),0)
assert.throws(()=>fixture.locate('type'),/Different constant/)
assert.throws(()=>fixture.locate('value/body'),/Invalid field/)
for(const rank of [0,1.5,4])assert.throws(()=>fixture.at('value',true,rank))
for(const [within,paths] of [
 [true,['value/fn/domain/type','value/fn/domain/value','value/arg/type']],
 [false,['value/fn/body','value/arg/value']]
]){
 assert.equal(fixture.count('value',within),paths.length)
 paths.forEach((path,i)=>{
  assert.equal(fixture.at('value',within,i+1),path)
  assert.equal(fixture.locate(path).rank,i+1)
 })
}
assert.equal(fixture.locate('value/fn/domain/type').binder.path,'value/fn')
const doubling=Array.from({length:53},(_,i)=>[i,i])
assert.throws(()=>occurrenceGroups({type:0,value:53,kind:[4,...doubling.map(()=>5)],
 children:[[],...doubling],payloads:[{name:'T'}]},'T'),/exact range/)
let checked=0
function verify(z,name,expected){
 const groups=occurrenceGroups(z,name)
 for(const [i,n] of expected.entries()){
  const root=i<2?'type':'value',within=i%2===1
  assert.equal(groups.count(root,within),n)
  assert.throws(()=>groups.at(root,within,n+1))
  for(let rank=1;rank<=n;rank++){
   const path=groups.at(root,within,rank)
   const result=groups.locate(path)
   assert.deepEqual([result.root,result.within,result.rank,result.total],[root,within,rank,n])
   const [start,...fields]=path.split('/')
   let node=z[start],binder=null,prefix=root
   for(const f of fields){
    if(f==='domain'||f==='type')binder??=prefix
    const slot=f==='body'?z.children[node].length-1:Number(f==='arg'||f==='value')
    node=z.children[node][slot]
    prefix+='/'+f
   }
   assert.equal(start,root)
   assert.equal(!!binder,within)
   assert.equal(result.binder?.path??null,binder)
   assert.equal(z.payloads[node].name,name)
   checked++
  }
 }
}
const totals=[0,0,0,0],patterns={},mixed=[]
for(const [id,t] of terms.entries()){
 const bytes=gunzipSync(file('terms/'+id+'.gz'))
 assert.equal(sha(bytes),t.sha)
 const z=JSON.parse(bytes)
 const counts=[...forward(z,z.type,t.dep),...forward(z,z.value,t.dep)]
 verify(z,t.dep,counts)
 if(id===1405||id===1407){
  assert.deepEqual(counts,[0,1,0,1])
  const binder=occurrenceGroups(z,t.dep).locate(t.path).binder
  assert.deepEqual(binder,{name:'accepted',path:'value/body'})
  const uses=binderUses(z,binder.path)
  assert.equal(uses.total,1)
  const argument=uses.at(1)
  const call=applicationSpine(z,argument.slice(0,-4))
  assert.equal(call.name,'_private.SE2Conjugate.ResidualGapSound.0.SE2Inverse.Trial.Chart.passing')
  assert.equal(call.args.length,2)
  assert.equal(call.args[1],argument)
 }
 const pattern=counts.map(n=>Number(n>0)).join('')
 patterns[pattern]=(patterns[pattern]||0)+1
 counts.forEach((v,i)=>totals[i]+=v)
 if(counts[2]&&counts[3])mixed.push({id,counts,dep:t.dep,name:t.name})
}
assert.equal(terms.length,1903)
assert.deepEqual(totals,[88,6,5011,97])
assert.equal(checked,5202)
assert.equal(mixed.length,28)
console.log({checked,packets:terms.length,patterns,totals,mixed:mixed.length})
console.log(mixed.sort((a,b)=>b.counts[2]+b.counts[3]-a.counts[2]-a.counts[3]).slice(0,4))
