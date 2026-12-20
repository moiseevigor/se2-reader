import {compareOccurrences} from './occurrence-groups.js'
import {inputContext,readerInputs} from './inputs.js'
import {positionVerdict} from './position-reviews.js'
import {application,binderUses,occurrences} from './locate.js'
import {escape as e,follow,geometry,ports} from './term.js'

const kernelRoles=[
 ['Eq.trans','Simplify the whole left side','The chained equality reduces the covector of the sum to t. This call carries that equality into a proposition. It is the archived reference.'],
 ['Eq.trans','Cancel the angular sum','The equality combines the first two pairings to replace the angular contribution by zero.'],
 ['Eq.trans','Simplify the first summand','The equality reduces the covector of a·u to zero inside a sum.'],
 ['hu','Scale the first zero','Apply scalar multiplication by a to the equality covector(u) = 0.'],
 ['hv','Scale the second zero','Apply scalar multiplication by b to the equality covector(v) = 0.'],
 ['hξ','Keep the time coefficient','Apply scalar multiplication by t to covector(ξ) = 1. This is why the time term survives.'],
 ['hk','Apply the covector','This is the call written explicitly in Lean. Its last argument is the original vector equation hk. The other six calls simplify the scalar result.']
]
function kernelCalls(term,z){
 if(term.sha!=='286ef92297e2ff0d31d5fb0794b0b87393d21b7c497a0e8546c57c9816565b1b')return []
 const hits=occurrences(z,'congrArg')
 if(hits.total!==7||hits.at(1)!==term.path)throw Error('Kernel references changed')
 return kernelRoles.map(([input,title,role],i)=>{
  const head=hits.at(i+1),app=head.replace(/(\/fn)+$/,'')
  const arg=app+'/arg'
  const {node,scope}=follow(z,arg)
  const binder=z.kind[node]===0?scope[z.payloads[node].index]:null
  let root=node
  while(z.kind[root]===5)root=z.children[root][0]
  const name=binder?z.payloads[binder.node].binderName:z.payloads[root].name
  if(head!==app+'/fn'.repeat(6)||z.payloads[follow(z,head).node].name!=='congrArg'||input!==name||
     (i===6&&binder?.path!=='value'+'/body'.repeat(13)))throw Error('Kernel argument changed')
  return {input,title,role,head,app,arg,binder:binder?.path}
 })
}

export function kernelEvidence(z,t){
 const calls=kernelCalls(t,z)
 if(!calls.length)return
 return {kernel:true,title:'Why the time component vanishes',
  steps:calls.map(({title,role,head,app,arg,input},i)=>{
   const call='Call '+(i+1)+' · '+title
   return [call,role,[[call+' · constant',head],[call+' · application',app],[call+' · last argument '+input,arg]]]
  })}
}

export function kernelStep(term,z){
 const calls=kernelCalls(term,z)
 if(!calls.length)return ''
 return '<div class="why kernelSteps"><small>Why the time component vanishes</small>'+
  '<p>The kernel equation hk says a·u + b·v + t·ξ = 0. Apply the covector to both sides. By linearity this gives a·0 + b·0 + t·1 = 0, so t = 0.</p>'+
  '<p>Lean takes those three pairings as hypotheses here. Their geometric justification is a separate step.</p>'+
  '<button data-route="'+calls[6].head+'">Inspect congrArg applied to hk →</button> '+
  '<button data-route="'+calls[6].binder+'">See the assumption hk →</button>'+
  '<details class="kernelCalls"><summary>Why are there seven calls to congrArg?</summary>'+
  '<p>The source writes one call. The compiled proof also records simplification. Compare the last arguments in proof-tree order, which differs from the order of the mathematical reasoning.</p>'+
  '<ol>'+calls.map(c=>'<li><button data-route="'+c.head+'">'+c.title+' · '+c.input+' →</button>'+
   '<button data-route="'+c.app+'">Application →</button> <button data-route="'+c.arg+'">Last argument →</button></li>').join('')+'</ol></details></div>'
}

function describeCall(context,calls,route){
 const index=calls.findIndex(c=>[c.head,c.app,c.arg].includes(route))
 if(index<0)return
 const c=calls[index]
 const label=route===c.head?'constant':route===c.arg?'last argument':'application'
 const options=[[c.head,'Constant'],[c.app,'Application'],[c.arg,'Last argument'],
  index===6?[calls[0].head,'Compare archived call 1']:[calls[6].head,'Compare call 7 on hk']]
 const links=options.filter(([path])=>route!==path).map(([path,title])=>
  '<button data-route="'+path+'">'+title+' →</button>')
 context.insertAdjacentHTML('beforeend','<div class="why kernelCall"><small>Editorial reading · Call '+(index+1)+' of 7 · '+label+'</small>'+
  '<p><b>'+c.title+'</b> · '+c.input+'</p><p class="inspection">'+c.role+'</p>'+links.join(' ')+'</div>')
}

export function explanationList(context,positions,source=false){
 if(!positions.length)return ()=>{}
 const list=document.createElement('details')
 list.className='explanationList'
 const summary=document.createElement('summary')
 summary.textContent='Linked explanations · '+positions.length
 list.append(summary)
 const rows=positions.map(target=>{
  const button=document.createElement('button')
  button.type='button'
  button.dataset.route=target.path
  button.textContent=target.label
  const status=document.createElement('span')
  button.append(status)
  list.append(button)
  return {button,status,target}
 })
 list.ontoggle=()=>{
  if(list.open)for(const {status,target} of rows)status.textContent=positionVerdict(target)
 }
 if(source){
  context.before(list)
  return
 }
 const back=document.createElement('button')
 back.className='beforeExplanation'
 back.textContent='← Return to previous proof position'
 back.hidden=true
 context.before(list,back)
 let selected
 list.onclick=event=>{
  const button=event.target.closest('button[data-route]')
  if(!button)return
  if(selected&&!back.dataset.route&&selected!==button.dataset.route)back.dataset.route=selected
  list.open=false
 }
 return route=>{
  selected=route
  if(route===back.dataset.route)delete back.dataset.route
  back.hidden=!back.dataset.route
  for(const {button,target} of rows){
   if(route===target.path)button.setAttribute('aria-current','location')
   else button.removeAttribute('aria-current')
  }
 }
}

export function finder(root,z,t,path,navigate,annotate,positions=[]){
 root.innerHTML='<form class="lookup"><input aria-label="Constant in this proof" type="search" placeholder="Find a constant in this proof" required><button>Search</button></form>'+
  '<div class="results" role="status"></div><div class="context"></div><div class="termTree"></div>'
 const calls=kernelCalls(t,z)
 const form=root.querySelector('form'),query=form.querySelector('input')
 const results=root.querySelector('.results'),context=root.querySelector('.context')
 const tree=root.querySelector('.termTree')
 const inputs=readerInputs(z,t.sha).rows
 const selectExplanation=explanationList(context,positions)
 const compare=compareOccurrences(z,visit)
 function inspect(route){
  const {node}=follow(z,route)
  selectExplanation(route)
  tree.innerHTML=geometry(z,t,route)
  context.replaceChildren()
  tree.querySelector('.switch button:last-child').textContent='Archived reference'
  const label=document.createElement('p')
  label.textContent=route===t.path?'Archived reference':route.startsWith('type')?'Statement · selected position':'Proof · selected position'
  context.append(label)
  const info=application(z,route)
  if(info){
   const arg=route.replace(/(\/fn)+$/,'')+'/arg'
   context.insertAdjacentHTML('beforeend','<button data-route="'+arg+'">'+e(info)+' →</button>')
  }
  if(ports[z.kind[node]].includes('body')){
   const b=document.createElement('button')
   b.textContent='Find uses of '+(z.payloads[node].binderName||'this binder')
   b.onclick=()=>{
    query.value=''
    search(binderUses(z,route),'References in this body, including nested types')
   }
   context.append(b)
  }
  compare(context,route,node)
  context.insertAdjacentHTML('beforeend',inputContext(z,inputs,route))
  describeCall(context,calls,route)
  annotate?.(context,route)
 }
 let matchPath
 function visit(route){
  inspect(route)
  const paused=results.querySelector('small')
  if(paused)paused.hidden=route===matchPath
  navigate(route)
 }
 function search(hits,title){
  results.textContent=title
  if(!hits.total){results.textContent+=' · No matches';return}
  results.insertAdjacentHTML('beforeend','<form><button type="button" aria-label="Previous occurrence">←</button><input type="number" aria-label="Occurrence number" min="1" required><span></span><button>Go</button><button type="button" aria-label="Next occurrence">→</button></form><small hidden>Viewing a different position. Go opens the numbered search match.</small>')
  const controls=results.querySelector('form')
  const [prev,input,count,,next]=controls.children
  input.max=hits.total
  count.textContent='of '+hits.total.toLocaleString('en-US')
  function show(n){
   input.value=n
   prev.disabled=n===1
   next.disabled=n===hits.total
   prev.onclick=()=>show(n-1)
   next.onclick=()=>show(n+1)
   matchPath=hits.at(n)
   visit(matchPath)
  }
  controls.onsubmit=event=>{event.preventDefault();show(input.valueAsNumber)}
  show(1)
 }
 form.onsubmit=event=>{
  event.preventDefault()
  if(!query.value.trim()){results.textContent='Enter part of a Lean constant name';return}
  search(occurrences(z,query.value),'Proof matches for “'+query.value.trim()+'”')
 }
 root.onclick=event=>{
  const button=event.target.closest('[data-route]')
  if(!button)return
  event.stopPropagation()
  visit(button.dataset.route)
  context.scrollIntoView({block:'nearest'})
  const active=tree.querySelector('.active')
  if(context.querySelector('.crossingContext'))active?.scrollIntoView({block:'nearest'})
  active?.focus({preventScroll:true})
 }
 try{inspect(path)}catch(error){
  context.textContent='Unable to open this position. '+error.message
  tree.innerHTML='<button data-route="'+t.path+'">Return to archived reference</button>'
 }
}
