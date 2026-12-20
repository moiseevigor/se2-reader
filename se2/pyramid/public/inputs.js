import {cuspEvidence} from './cusp-window.js'
import {depths} from './input-depths.js'
import {escape as e,follow} from './term.js'
import {binderUses} from './locate.js'

// The caller passes the digest verified by fetchTerm. Without a recorded
// comparison, require identical domain nodes throughout the shared prefix.
export function pairedInputs(z,sha){
 const verified=depths[sha]
 let type=z.type,value=z.value,depth=0
 const rows=[],unmatched=[]
 while(z.kind[type]===7){
  const next=verified?verified[rows.length]:depth
  if(next===undefined)break
  while(depth<next&&z.kind[value]===8){
   value=z.children[value][2]
   depth++
  }
  if(depth!==next||z.kind[value]!==6)break
  const different=z.children[type][0]!==z.children[value][0]
  if(!verified&&different)break
  const name=z.payloads[type].binderName||'anonymous'
  const local=z.payloads[value].binderName||'anonymous'
  const skipped=depth-rows.length
  const detail=skipped?'The proof has '+skipped+' extra local definitions before this input. Lean compared the types with these locals kept separate.':
   different?'The archived types differ in local definitions. Lean matched the expressions after substituting their values.':''
  rows.push({statement:'type'+'/body'.repeat(rows.length),proof:'value'+'/body'.repeat(depth),depth,detail,
   label:(rows.length+1)+' · '+name+(name===local?'':' → '+local)})
  type=z.children[type][1]
  value=z.children[value][1]
  depth++
 }
 const stop='value'+'/body'.repeat(depth)
 while(z.kind[type]===7){
  const i=rows.length+unmatched.length
  unmatched.push({path:'type'+'/body'.repeat(i)+'/domain',label:(i+1)+' · '+(z.payloads[type].binderName||'anonymous')})
  type=z.children[type][1]
 }
 return {rows,remaining:unmatched.length>0,unmatched,stop}
}

const jump=(path,label)=>'<button data-route="'+e(path)+'">'+e(label)+' →</button>'

export function readerInputs(z,sha){
 const result=pairedInputs(z,sha)
 const cusp=cuspEvidence(z,sha)
 if(cusp){
  if(result.unmatched.length!==1||result.unmatched[0].path!==cusp.input.statement+'/domain')
   throw Error('Unexpected cusp input')
  result.rows.push(cusp.input)
  result.unmatched=[]
  result.remaining=false
 }
 return result
}

export function inputPanel(host,z,sha){
 const {rows,remaining,unmatched,stop}=readerInputs(z,sha)
 if(!rows.length&&!remaining)return
 const note=remaining?'<p>Statement only here. No matching proof binder was established for these inputs. Their reference counts are unknown.</p>'+
  unmatched.map(row=>jump(row.path,row.label)).join('')+jump(stop,'Inspect where pairing stopped'):''
 if(!rows.length){host.innerHTML=note;return}
 host.innerHTML='<label>Trace a statement input<select><option value="">Choose a parameter or assumption</option>'+
  rows.map((row,i)=>'<option value="'+i+'">'+e(row.label)+'</option>').join('')+
  '</select></label><div role="status"></div>'+note
 const select=host.querySelector('select'),out=host.querySelector('div')
 select.onchange=()=>{
  const row=rows[select.value]
  if(!row){out.replaceChildren();return}
  out.innerHTML=(row.detail?'<p>'+e(row.detail)+'</p>':'')+jump(row.statement+'/domain','Statement type')+jump(row.proof,'Proof input')
  try{
   const uses=binderUses(z,row.proof)
   const text=uses.total?uses.total.toLocaleString('en-US')+' reference'+(uses.total===1?'':'s')+
    (row.branch?' in the pair branch.':' in the proof, including nested types. A reference alone does not establish necessity.'):
    'No explicit references in the proof body. The stated input still applies.'
   out.insertAdjacentHTML('beforeend','<p>'+text+'</p>'+
    (uses.total?jump(uses.at(1),uses.total===1?'See reference':'First reference'):''))
  }catch{
   out.insertAdjacentHTML('beforeend','<p>Reference count unavailable.</p>')
  }
 }
}

export function inputContext(z,rows,path){
 const {node,scope}=follow(z,path)
 const binder=z.kind[node]===0?scope[z.payloads[node].index]?.path:path.replace(/\/domain$/,'')
 const row=rows.find(x=>x.proof===binder||x.statement===binder)
 if(!row)return ''
 return '<div class="inputTrace">Input '+e(row.label)+'<br>'+
  (path===row.statement+'/domain'?'':jump(row.statement+'/domain','Statement type'))+
  (path===row.proof?'':jump(row.proof,'Proof input'))+'</div>'
}
