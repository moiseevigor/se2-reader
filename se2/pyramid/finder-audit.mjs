import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {binderUses,occurrences} from './public/locate.js'

const file=name=>read(new URL('public/'+name,import.meta.url))
const terms=JSON.parse(file('atlas.json'))
let binders=0,samples=0,empty=0,top=0
// Forward multiplicities by number of intervening scopes. The reader uses a
// backward recurrence instead. Select the outermost body binder when present.
function check(z){
 const start=z.value
 if(![6,7,8].includes(z.kind[start]))return
 binders++
 const body=z.children[start].at(-1)
 const mass=[]
 mass[body]=new Map([[0,1]])
 let total=0
 for(let i=body;i>=0;i--){
  if(!mass[i])continue
  const k=z.kind[i]
  for(const [d,m] of mass[i]){
   if(k===0&&d===+z.payloads[i].index)total+=m
   for(const [slot,child] of z.children[i].entries()){
    const depth=d+Number(k===8?slot===2:(k===6||k===7)&&slot===1)
    const a=mass[child]??=new Map()
    a.set(depth,(a.get(depth)||0)+m)
   }
  }
  mass[i]=null
 }
 const hits=binderUses(z,'value')
 assert.equal(hits.total,total)
 top=Math.max(top,total)
 if(!total){empty++;return}
 for(const n of new Set([1,Math.ceil(total/2),total])){
  const path=hits.at(n)
  let depth=0,i=body
  const [root,field,...fields]=path.split('/')
  assert.equal(root,'value')
  assert.equal(field,'body')
  for(const f of fields){
   if(f==='body')depth++
   const slot=f==='body'?z.children[i].length-1:Number(f==='arg'||f==='value')
   i=z.children[i][slot]
  }
  assert.equal(z.kind[i],0)
  assert.equal(+z.payloads[i].index,depth)
  samples++
 }
}
// The same node #0 means the outer x in the let value and inner x in its body.
// A second shared #0 outside the let and #1 in the body both refer to outer x.
const small={kind:[4,0,0,5,8,5,6],payloads:[{name:'T'},{index:0},{index:1},{},{binderName:'x'},{},{binderName:'x'}],
 children:[[],[],[],[1,2],[0,1,3],[4,1],[0,5]],value:6}
const outer=binderUses(small,'value')
assert.equal(outer.total,3)
assert.deepEqual([1,2,3].map(outer.at),['value/body/fn/value','value/body/fn/body/arg','value/body/arg'])
const inner=binderUses(small,'value/body/fn')
assert.equal(inner.total,1)
assert.equal(inner.at(1),'value/body/fn/body/fn')
assert.throws(()=>outer.at(4))
assert.throws(()=>binderUses(small,'value/body/arg'))
for(const [id,t] of terms.entries()){
 const buf=gunzipSync(file('terms/'+id+'.gz'))
 assert.equal(createHash('sha256').update(buf).digest('hex'),t.sha)
 const z=JSON.parse(buf)
 check(z)
 const hits=occurrences(z,t.dep)
 assert(hits.total>0)
 for(const n of [1,hits.total]){
  let node=z.value
  for(const f of hits.at(n).split('/').slice(1)){
   const cs=z.children[node]
   node=cs[f==='body'?cs.length-1:Number(f==='arg'||f==='value')]
  }
  assert.equal(z.kind[node],4)
  assert(z.payloads[node].name.toLowerCase().includes(t.dep.toLowerCase()))
 }
}
console.log({packets:terms.length,binders,samples,empty,top})
