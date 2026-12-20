import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {cuspEvidence} from './public/cusp-window.js'
import {pairedInputs,readerInputs,inputContext} from './public/inputs.js'
import {binderUses} from './public/locate.js'
import {follow} from './public/term.js'

const file=name=>read(new URL('public/'+name,import.meta.url))
const terms=JSON.parse(file('atlas.json'))
const stats={packets:terms.length,paired:0,branch:0,unpaired:0,empty:0,renamed:0,partial:0,unequal:0,checked:0}
// Propagate multiplicities forward in each proof prefix. References to its
// i-th binder at depth d have de Bruijn index d-i-1.
function counts(z,rows){
 const mass=[]
 const depth=(rows.at(-1)?.depth??-1)+1
 const stride=depth+1
 const sums=Array(depth).fill(0)
 let node=z.value
 for(let i=0;i<depth;i++){
  const body=z.children[node].at(-1)
  // Earlier inputs can occur in later input types too.
  for(const field of z.children[node].slice(0,-1))add(field,i,1)
  node=body
 }
 add(node,depth,1)
 // Prefix length is frozen at each domain. An inner lambda in the
 // type of input i cannot refer to i or any later statement input.
 function add(n,d,m,prefix=d){
  const key=d*stride+prefix
  const map=mass[n]??=new Map()
  map.set(key,(map.get(key)||0)+m)
 }
 for(let n=mass.length-1;n>=0;n--){
  if(!mass[n])continue
  for(const [key,m] of mass[n]){
   const prefix=key%stride,d=Math.floor(key/stride)
   if(z.kind[n]===0){
    const i=d-1-z.payloads[n].index
    if(i>=0&&i<prefix)sums[i]+=m
   }
   const children=z.children[n]
   children.forEach((child,j)=>add(child,d+Number([6,7,8].includes(z.kind[n])&&j===children.length-1),m,prefix))
  }
 }
 return sums
}
for(const [id,t] of terms.entries()){
 const buf=gunzipSync(file('terms/'+id+'.gz'))
 assert.equal(createHash('sha256').update(buf).digest('hex'),t.sha)
 const z=JSON.parse(buf)
 const {rows,remaining,unmatched}=pairedInputs(z,t.sha)
 const visible=readerInputs(z,t.sha)
 const baseline=pairedInputs(z)
 assert.deepEqual(rows.slice(0,baseline.rows.length),baseline.rows)
 assert.equal(rows.length+unmatched.length,baseline.rows.length+baseline.unmatched.length)
 for(const item of unmatched)follow(z,item.path)
 if(visible.remaining)stats.partial++
 stats.unpaired+=visible.unmatched.length
 if(id===1551){
  assert.equal(remaining,true)
  assert.equal(visible.remaining,false)
  assert.equal(readerInputs(z,'other').unmatched.length,1)
  const branch=visible.rows.at(-1)
  assert.equal(branch.statement+'/domain',unmatched[0].path)
  const node=follow(z,branch.proof).node
  assert.equal(z.kind[node],6)
  assert.equal(z.payloads[node].binderName,'mem')
  const [total]=counts({...z,value:node},[{depth:0}])
  assert.equal(total,2)
  const hits=binderUses(z,branch.proof)
  assert.equal(hits.total,total)
  for(const n of [1,2]){
   assert.ok(inputContext(z,visible.rows,hits.at(n)).includes('data-route="'+unmatched[0].path+'"'))
   stats.checked++
  }
  const links=cuspEvidence(z,t.sha).steps.flatMap(step=>step[2])
  assert.equal(new Set(links.map(([,path])=>path)).size,10)
  for(const [,path] of links)follow(z,path)
  stats.branch++
 }else assert.deepEqual(rows,visible.rows)
 const sums=counts(z,rows)
 let a=z.type,b=z.value
 for(const [i,row] of rows.entries()){
  while(z.kind[b]===8)b=z.children[b][2]
  assert.equal(z.kind[b],6)
  assert.equal(follow(z,row.statement).node,a)
  assert.equal(follow(z,row.proof).node,b)
  if(z.children[a][0]!==z.children[b][0])assert.ok(row.detail)
  if(z.payloads[a].binderName!==z.payloads[b].binderName)stats.renamed++
  a=z.children[a][1]
  b=z.children[b][1]
  const hits=binderUses(z,row.proof)
  assert.equal(hits.total,sums[row.depth],id+' '+row.label)
  stats.paired++
  if(!hits.total){stats.empty++;continue}
  for(const rank of new Set([1,hits.total])){
   const path=hits.at(rank)
   assert.ok(inputContext(z,rows,path).includes('data-route="'+row.statement+'/domain"'))
   stats.checked++
  }
 }
 if(z.kind[a]===7&&z.kind[b]===6){
  assert.notEqual(z.children[a][0],z.children[b][0])
  stats.unequal++
 }
 while(z.kind[a]===7){
  a=z.children[a][1]
 }
}
console.log(stats)
