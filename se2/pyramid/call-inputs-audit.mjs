import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {directCall,suppliedInputs} from './public/call-inputs.js'
import {follow} from './public/term.js'

const file=name=>read(new URL('public/'+name,import.meta.url))
const terms=JSON.parse(file('atlas.json'))
const index=new Map(terms.map((t,i)=>[t.name,i]))
const cache=new Map()
function packet(id){
 if(!cache.has(id)){
  const data=gunzipSync(file('terms/'+id+'.gz'))
  assert.equal(createHash('sha256').update(data).digest('hex'),terms[id].sha)
  const z=JSON.parse(data)
  assert.equal(z.name,terms[id].name)
  if(cache.size>=20)cache.delete(cache.keys().next().value)
  cache.set(id,z)
 }
 return cache.get(id)
}
const recovered={}
const stats={links:0,bare:0,applied:0,partial:0,paired:0,unpaired:0,caller:0,local:0,computed:0}
for(const [id,t] of terms.entries()){
 const z=packet(id)
 for(const [side,refs] of Object.entries(t.links)){
  for(const [target,suffix] of Object.entries(refs)){
   stats.links++
   const head=side+suffix
   const call=directCall(z,head,index)
   if(!head.endsWith('/fn')){
    assert.equal(call,undefined)
    stats.bare++
    continue
   }
   stats.applied++
   assert.equal(call.id,+target)
   assert.equal(call.head,head)
   const callee=packet(+target)
   const {rows,partial,expansion}=suppliedInputs(z,t,call,callee)
   const labels=[]
   let type=callee.type
   while([7,8].includes(callee.kind[type])){
    if(callee.kind[type]===7)labels.push(callee.payloads[type].binderName||'anonymous')
    type=callee.children[type].at(-1)
   }
   const prefix=labels.length
   if(expansion){
    let n=type,arity=0
    while(callee.kind[n]===5){arity++;n=callee.children[n][0]}
    assert.equal(callee.kind[n],4)
    assert.equal(callee.payloads[n].name,expansion.name)
    const malformed={...callee,payloads:callee.payloads.slice()}
    malformed.payloads[n]={name:'Unknown.predicate'}
    assert.equal(suppliedInputs(z,t,call,malformed).rows.length,prefix)
    malformed.payloads[n]={name:arity===1?'Ne':'Not'}
    assert.equal(suppliedInputs(z,t,call,malformed).rows.length,prefix)
    labels.push(...expansion.labels)
   }
   let route=head,i=0
   while(route.endsWith('/fn')){
    route=route.slice(0,-3)
    const arg=route+'/arg'
    assert.equal(call.args[i],arg)
    if(i>=labels.length){
     assert.equal(rows[i],undefined)
     stats.unpaired++
    }else{
     const row=rows[i]
     assert.equal(row.result,i>=prefix)
     if(row.result)recovered[expansion.name]=(recovered[expansion.name]??0)+1
     assert.equal(row.path,arg)
     assert.equal(row.label,labels[i])
     stats.paired++
     const {node,scope}=follow(z,arg)
     if(z.kind[node]===0){
      const binder=scope[z.payloads[node].index]
      assert.equal(row.binder,binder.path)
      if(row.source.startsWith('Caller input'))stats.caller++
      else stats.local++
     }else{
      assert.equal(row.binder,undefined)
      stats.computed++
     }
    }
    i++
   }
   assert.equal(i,call.args.length)
   assert.equal(partial,i<labels.length)
   if(partial)stats.partial++
  }
 }
}
console.log(stats,recovered)
assert.deepEqual(recovered,{StrictMonoOn:140,StrictAntiOn:20,Not:9,'Function.Injective':6,Monotone:6,Ne:5,'Set.InjOn':5,ContinuousAt:4,StrictAnti:3,StrictMono:3,ContinuousOn:2})
assert.equal(stats.paired,16776)
assert.equal(stats.unpaired,0)
assert.equal(stats.links,3181)
