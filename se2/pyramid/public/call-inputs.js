import {resultInputs} from './result-inputs.js'
import {escape as e,fetchTerm,follow} from './term.js'
import {readerInputs} from './inputs.js'

const edition='744528a185191325cae46e0bfd1a46d517c2305ca9267731226a0bdd52ba90cd'

// Only contiguous applications count. Never cross a let, coercion or projection
// to recover a plausible head. Argument order includes Lean's implicit inputs.
export function applicationSpine(z,path){
 const root=path.replace(/(\/fn)+$/,'')
 let {node}=follow(z,root)
 let head=root
 const args=[]
 while(z.kind[node]===5){
  args.push(head+'/arg')
  node=z.children[node][0]
  head+='/fn'
 }
 if(!args.length||z.kind[node]!==4)return
 const name=z.payloads[node].name
 return {name,head,args:args.reverse()}
}

export function directCall(z,path,index){
 const call=applicationSpine(z,path)
 if(!call||!index.has(call.name))return
 return {...call,id:index.get(call.name)}
}

export function suppliedInputs(z,t,call,callee){
 if(callee.name!==call.name)throw Error('Different declaration')
 const inputs=readerInputs(z,t.sha).rows
 const rows=[]
 // A let introduces a definition in the type, consuming no call argument.
 function nextBinder(node){
  while(callee.kind[node]===8)node=callee.children[node][2]
  return node
 }
 let type=nextBinder(callee.type)
 let expansion,used=0
 for(const path of call.args){
  let label
  if(callee.kind[type]===7){
   label=callee.payloads[type].binderName||'anonymous'
   type=nextBinder(callee.children[type][1])
  }else{
   expansion??=resultInputs(callee,type)
   if(!expansion||used>=expansion.labels.length)break
   label=expansion.labels[used++]
  }
  const {node,scope}=follow(z,path)
  let source='Expression',binder
  if(z.kind[node]===0){
   const local=scope[z.payloads[node].index]
   binder=local.path
   const input=inputs.find(row=>row.proof===binder||row.statement===binder)
   source=input?'Caller input '+input.label:'Local binder · '+(z.payloads[local.node].binderName||'anonymous')
  }else{
   let head=node
   while(z.kind[head]===5)head=z.children[head][0]
   if(z.kind[head]===4)source=(head===node?'Constant · ':'Application · ')+z.payloads[head].name
  }
  rows.push({label,path,source,binder,result:used>0})
 }
 return {rows,expansion,partial:callee.kind[type]===7||used<(expansion?.labels.length??0)}
}

function button(path,label){
 return '<button data-route="'+e(path)+'">'+e(label)+' →</button>'
}

export function callInputs(host,z,t,path,terms,index,indexDigest,signal){
 const calls=[directCall(z,path,index)]
 if(path.endsWith('/arg')){
  const parent=path.slice(0,-4)
  const enclosing=directCall(z,parent,index)
  if(enclosing)calls.push(enclosing)
  else if(z.kind[follow(z,path).node]===0){
   const spine=applicationSpine(z,parent)
   if(spine&&spine.args.includes(path)){
    const position=spine.args.indexOf(path)+1
    host.insertAdjacentHTML('beforeend','<div class="inputTrace argumentUse"><b>Argument '+position+' of '+spine.args.length+
     ' · '+e(spine.name.split('.').at(-1))+'</b><p>This counts supplied arguments, including implicit ones. The called declaration has no separate packet in this index.</p>'+
     button(spine.head,'Inspect the called constant')+'</div>')
   }
  }
 }
 for(const call of calls){
  if(!call)continue
  const box=document.createElement('details')
  box.className='callInputs inputTrace'
  const title=terms[call.id].title
  const selected=call.args.indexOf(path)
  box.innerHTML='<summary>'+e(selected<0?'Inputs to '+title:title+' · argument '+(selected+1))+'</summary><div role="status"></div>'
  host.append(box)
  const out=box.querySelector('div')
  let loaded=false
  box.ontoggle=async()=>{
   if(!box.open||loaded)return
   loaded=true
   out.textContent='Checking the called theorem…'
   try{
    if(await indexDigest!==edition)throw Error('Index mismatch')
    const callee=await fetchTerm(call.id,terms[call.id],signal)
    if(!box.isConnected)return
    const {rows,partial,expansion}=suppliedInputs(z,t,call,callee)
    const gap=call.args.length-rows.length
    out.innerHTML='<p>'+e(call.name)+'</p>'+
      '<p>Arguments in Lean order, including implicit inputs. This shows how the call is written. Check the source of each premise separately.</p>'+
      (expansion?'<p><b>Applying the result · '+e(expansion.name)+'</b></p>'+
       '<p>This call uses the result as a function. In generic notation, supplying '+e(expansion.labels.join(', '))+' gives '+e(expansion.conclusion)+'.</p>'+
       '<a href="lean/ResultInputs.lean" target="_blank">Read the Lean equality proofs ↗</a>':'')+
      (partial?'<p>Partial application. More inputs remain.</p>':'')+
      (gap?'<p>'+gap+(gap===1?' trailing argument has':' trailing arguments have')+' no visible binder here. The result type may need unfolding.</p>':'')+
      (rows.length?'<label>Called theorem input<select>'+
       (selected>=rows.length?'<option value="" selected>Selected argument has no visible binder</option>':'')+rows.map(({label,result},i)=>
       '<option value="'+i+'"'+(i===selected?' selected':'')+'>'+(i+1)+(result?' · Result · ':' · ')+e(label)+'</option>').join('')+'</select></label><div></div>':'')+
      (path===call.head?'':button(call.head,'Called theorem here'))
    const select=out.querySelector('select')
    if(!select)return
    select.onchange=()=>{
     const row=rows[select.value]
     if(!row){out.querySelector('div').replaceChildren();return}
     out.querySelector('div').innerHTML='<p>'+e(row.source)+'</p>'+
      (row.path===path?'Selected argument. ':button(row.path,'Inspect argument'))+
      (row.binder?button(row.binder,'Where it enters scope'):'')
    }
    select.onchange()
   }catch{
    loaded=false
    out.textContent='Could not match the called theorem. Close and reopen to retry.'
   }
  }
 }
}
