import {config,story,tour,steps,notes as remarks,storage} from './config.js'
import {callInputs} from './call-inputs.js'
import {showAxioms,axiomsOf} from './axioms.js'
import {passageReviews} from './passage-reviews.js'
import {inputPanel} from './inputs.js'
import {checkedSource,readingEdition} from './editions.js'
import {readReviews,linkNotes,judgment,saveReview,statuses} from './manuscript-reviews.js'
import {reviewIndex} from './position-reviews.js'
import {readingPath,rememberCitation,restoreCitation,strategy,useInCaller} from './reading-path.js'
import {digest,clauses,clauseText,cutStep,matchesEdition} from './clauses.js'
import {annotateClaim,level,labels} from './coverage.js'
import {explorer,relations} from './explorer.js'
import {factsOf} from './facts.js'
import {finder,kernelStep,explanationList} from './finder.js'
import {escape as e,fetchTerm,signature} from './term.js'
// A project may bring guides written for its own manuscripts. They load beside its data, so nothing waits in line.
const [guides,books,rawIndex]=await Promise.all([import(config.guides?'./guides.js':'./no-guides.js'),fetch('books.json').then(r=>r.json()),fetch('atlas.json').then(r=>r.text())])
const {clauseScope,rankGuide,rankStep,rankNote,kernelGuide,rotationGuide,rotationNote,stepTargets,stepGuides,stepLocation,proofSteps,stepGuide,
 stepContext,restoreStep,marginGuide,marginContext,guideSearch,attachInversionReviews,inversionPositions,inversionLocation,reviewInversionUse,
 clockGuide,clockNote,clockPosition,windingGuide,windingPosition,windingNote,incidenceGuide,premise,premisePositions,explainPremise,incidenceLocation,
 guideLinks,showLinks,branches,branchButton,extrema,extremaButton,foldSign,foldBranchLabel,slopeGuide,slopeNote,slopePosition,foldGuide,roots,
 rootButton,continuity,continuityButton,crossingClauses,crossingUse,crossingStep,attachCrossing,crossingContext,cutConverse}=guides
const $=id=>document.getElementById(id)
const terms=JSON.parse(rawIndex)
const indexDigest=digest(rawIndex)
const axiomPanel='<details class="axioms"><summary>Checking archived axioms…</summary></details>'
const locations=terms.map(()=>[])
books.forEach((b,i)=>b.claims.concat(b.passages).forEach((x,j)=>x.ids.forEach(id=>locations[id].push([i,j]))))
const index=new Map(terms.map((t,i)=>[t.name,i]))
const preferred=config.preferred||[]
// Manuscripts are numbered only when there are several.
const part=i=>story.length>1?(['I','II','III'][i]??i+1)+' · ':''
let s,b,c,t,chapter,sequence=0,packet,readKey
let map,request,branch,landed,left='',facts
const graphLink=()=>window.bistro?.send
const openFact=id=>graphLink()('open',{kind:'node',id:'F:'+id})
const phone=matchMedia('(max-width:960px)')
function explore(level,book,claim,id,open=true){
 const x=books[book].claims.concat(books[book].passages)[claim]
 change({book,claim,id:id??x.ids.find(k=>terms[k].name.endsWith('.'+preferred[book]))??x.ids[0],explore:open?String(level):'',format:'read',view:'read',route:'',focus:'claim'})
}
// Closing keeps the choice: the article opens on it and the evidence beside it.
function closeExplorer(){left=s.explore;change({explore:'',refs:'',fact:''})}
// A click in the tree chooses, in the small view and the large one alike. Answers whether the choice changed.
function pickNode(a){
 const open=s.explore!==''||phone.matches,was=location.hash
 if(a.fact)change({fact:a.fact,explore:s.explore||'2'})
 else if(a.level===0){if(open)explore(0,s.book,s.claim,s.id)}
 else explore(a.level,s.book,a.claim,a.term,open)
 if(location.hash===was)return false
 if(!open)left=String(a.level)
 return true
}
phone.onchange=()=>s&&showBranch()
function showBranch(){
 const on=s.mode==='geometry'&&s.explore!==''
 main.classList.toggle('exploring',on&&!phone.matches)
 $('expand').setAttribute('aria-pressed',String(on))
 $('expand').textContent=on?'Close':'Open larger'
 branch??=explorer($('branch'),{books,terms,story,go:explore,verdict,axioms:name=>axiomsOf(name,indexDigest),lean:id=>fetchTerm(id,terms[id]).then(z=>z.lean),close:closeExplorer,pick:id=>change({fact:id,explore:s.explore||'2'}),graph:config.factsInGraph&&graphLink()&&openFact,read:()=>{panel('article');land(true)}})
 branch.show({book:s.book,claim:s.claim,id:s.id,level:s.explore===''?2:+s.explore,facts:s.refs?facts:null,fact:s.fact},lit=>map?.light(on||phone.matches?lit:null,s.explore===''?2:+s.explore))
}
// Bring the article to the branch item that was chosen, and say where it landed.
function land(force){
 const level=s.explore||left
 force||=!!left;left=''
 if(level==='')return
 const key=[level,s.book,s.claim,s.id].join()
 if(key===landed&&!force)return
 landed=key
 const mark=level==='3'&&anchors(s.id)[0]
 const at=mark||$('reader').querySelector(level==='0'?'.question':'h1')
 if(!at)return
 // Scroll the article only: scrollIntoView would also move the page.
 const r=$('reader')
 r.scrollTop=mark?r.scrollTop+mark.getBoundingClientRect().top-r.getBoundingClientRect().top-r.clientHeight/3:0
 for(const old of r.querySelectorAll('.landed'))old.classList.remove('landed')
 void at.offsetWidth
 at.classList.add('landed')
}
async function updateGeometry(serial,all){
 if(s.mode!=='geometry'){
  map?.pause()
  showBranch()
  return
 }
 try{
  if(!map){
   const {pyramid}=await import('./graph.js')
   if(serial!==sequence)return
   map=pyramid($('graph'),pickNode,ev=>s.explore!==''&&branch.keys(ev))
   $('refs').hidden=!config.references
   $('refs').onclick=()=>change({refs:s.refs?'':'1',fact:'',explore:s.explore||'2'})
   $('expand').onclick=()=>s.explore===''?change({explore:'2'}):closeExplorer()
  }
  if(s.refs)facts??=await factsOf(books,terms,relations(books,terms))
  if(serial!==sequence)return
  map.facts=s.refs?facts.draw(s.book):null;map.fact=s.fact
  $('refs').classList.toggle('on',!!s.refs);$('refs').setAttribute('aria-pressed',String(!!s.refs));$('refKey').hidden=!s.refs
  map({...b,claims:all,label:story[s.book].question},b.passages.length?[...story[s.book].groups,[b.claims.length,'Additional passages']]:story[s.book].groups,terms,s.claim,s.id)
  showBranch()
 }catch{
  if(serial!==sequence)return
  $('tip').hidden=false
  $('tip').textContent='Geometry unavailable. You can still read the article and inspect Lean.'
 }
}
const main=document.querySelector('main')
function panel(name){
 main.dataset.panel=name
 for(const button of $('panels').children)button.setAttribute('aria-pressed',String(button.dataset.panel===name))
}
function change(update,path=('claim' in update)?[]:readingPath()){
 const u={...s,...update}
 if('claim'in update&&!('fact'in update))u.fact=''
 for(const k of ['refs','fact'])if(!u[k])delete u[k]      // the address stays as it was while references are off
 if('claim'in update||update.locate==='yes'||update.focus){delete u.phrase;delete u.clause}
 const hash='#'+new URLSearchParams(u)
 if(path.length){
  history.pushState({readingPath:path},'',hash)
  render()
 }else location.hash=hash
}
function select(book,claim,id=null,path=[]){
 panel('article')
 if(book===s.book&&claim===s.claim&&id===null&&s.format==='read'&&s.focus==='claim'){
  $('reader').scrollTop=0
  return
 }
 let bookData=books[book],x=bookData.claims.concat(bookData.passages)[claim]
 id??=x.ids.find(k=>terms[k].name.endsWith('.'+preferred[book]))??x.ids[0]
 change({book,claim,id,format:'read',view:'read',route:'',focus:'claim',explore:s.explore&&'2'},path)
}
function detour(book,claim,link){
 if(!link)link=$('reader').querySelector('[data-strategy]')
 const hash='#'+new URLSearchParams(s)
 const path=rememberCitation($('reader'),s.book,s.claim,b.sha,link,hash)
 select(book,claim,null,path)
}
function returnToCaller(){
 const path=[...readingPath()]
 const origin=path.pop()
 if(!origin||books[origin.book]?.sha!==origin.edition)return
 history.pushState({readingPath:path,origin},'',origin.hash)
 panel('article')
 render()
}
function openTerm(id){
 panel('article')
 showCoverage=true
 let choices=locations[id]
 let [book,claim]=choices.find(([i,j])=>i===s.book&&s.claim===j)||choices.find(([i,j])=>books[i].claims.concat(books[i].passages)[j].id===terms[id].claim)||choices[0]
 change({book,claim,id,format:'read',view:'read',route:'',focus:'claim',mode:s.mode==='article'?'lean':s.mode,locate:'yes'})
}
const groupFor=(i,j)=>story[i].groups.findLastIndex(([start])=>j>=start)
const action=(text,attr,clazz='')=>'<button class="'+clazz+'" '+attr+'>'+text+'</button>'
function statement(i,j){
 let x=books[i].claims.concat(books[i].passages)[j]
 return action('<span>'+e(x.number)+'</span>'+e(x.title),'data-pick="'+i+','+j+'"','item '+(s.book===i&&s.claim===j?'chosen':''))
}
function outline(expanded=false){
 let html='<div class="sectionTitle"><b>Reading order</b>'+action('Overview','data-intro')+'</div>'
 story[s.book].groups.forEach(([start,title],n)=>{
   let end=story[s.book].groups[n+1]?.[0]??b.claims.length
   html+='<details '+(expanded||n===chapter?'open':'')+'><summary>'+e(title)+'</summary>'
   for(let j=start;j<end;j++)html+=statement(s.book,j)
   html+='</details>'
 })
 return html+'<details '+(expanded||s.claim>=b.claims.length?'open':'')+'><summary>Additional passages</summary>'+b.passages.map((x,j)=>statement(s.book,j+b.claims.length)).join('')+'</details>'
}
function modal(title,html){
 $('modalTitle').textContent=title;$('modal').innerHTML=html
 if(!$('dialog').open)$('dialog').showModal()
 $('modal').scrollTop=0
}
function intro(){
 const {title=story[0].title,lead='',links=[]}=config.intro||{}
 // Links lead only to pages of this atlas.
 const pages=links.filter(([to])=>/^[\w-]+\.html(#[\w-]+)?$/.test(to))
 modal(title,(lead?'<p>'+e(lead)+'</p>':'')+
  story.map((a,i)=>'<h3>'+e(part(i)+a.question)+'</h3><p>'+e(a.lead)+'</p>'+statement(i,a.start)).join('')+
  (tour.length?'<h3>Guided reading · '+tour.length+' stops</h3>'+tour.map(([i,j])=>statement(i,j)).join(''):'')+
  (story.length===1?'<h3>Sections</h3>'+story[0].groups.map(g=>'<p><b>'+e(g[1])+'</b><br>'+e(g[2])+'</p>').join(''):'')+
  (pages.length?'<h3>Other arguments</h3>'+pages.map(([to,label])=>'<p><a href="'+to+'">'+e(label)+' →</a></p>').join(''):'')+
  '<p>The pyramid groups statements by mathematical purpose. Lean links show direct constant occurrences between indexed theorem bodies. Neither placement nor a reference establishes logical necessity.'+(remarks.links?' '+e(remarks.links):'')+'</p>')
}
function termRow(id,caption=''){
 let x=terms[id]
 return action('<span>'+e(x.title)+'</span><small>'+e(caption||x.name)+'</small>','data-term="'+id+'"','termRow '+(id===s.id?'chosen':''))
}
function find(){
 modal('Find a proof','<input id="query" placeholder="Statement, phrase, Lean name or dependency" type="search" aria-label="Search proofs"><div id="matches"></div>')
 let q=$('query');q.focus()
 guideSearch(q,$('matches'),index,reopenPosition,()=>{
   let raw=q.value.toLowerCase().trim(),match=v=>v.toLowerCase().includes(raw),hits=[]
   books.forEach((a,i)=>a.claims.concat(a.passages).forEach((x,j)=>{
    if(match(x.title+' '+x.id+' '+x.number+' '+x.scope))hits.push(statement(i,j))
   }))
   let ts=terms.flatMap((x,i)=>match(x.name+' '+x.title+' '+x.scope+' '+x.dep)?[i]:[])
   let start=0,all=hits.concat(ts.map(i=>termRow(i)))
   function show(){
    $('matches').innerHTML='<p>'+hits.length+' passages · '+ts.length+' declarations</p>'+all.slice(0,start+=45).join('')+(start<all.length?'<button id="more">Show more</button>':'')
    if($('more'))$('more').onclick=show
   }show()
 })
}
let showCoverage=true
let selectionIds=[],selectionClause
document.addEventListener('selectionchange',()=>{
 const sel=getSelection(),prose=$('reader').querySelector('.prose')
 const inside=sel.rangeCount&&!sel.isCollapsed&&prose?.contains(sel.anchorNode)&&prose.contains(sel.focusNode)
 $('inspect').hidden=!inside
 if(!inside)return
 const range=sel.getRangeAt(0)
 const marks=[...prose.querySelectorAll('[data-links]')]
    .filter(el=>range.intersectsNode(el))
 selectionClause=marks.every(el=>el.dataset.clause===marks[0].dataset.clause)?marks[0]?.dataset.clause:undefined
 selectionIds=[...new Set(marks.flatMap(el=>el.dataset.links.split(',').map(Number)))]
})
$('inspect').onmousedown=ev=>ev.preventDefault()
$('inspect').onclick=()=>coverageList(selectionIds,'selection',selectionClause)

function unavailableEdition(problem,lines){
 const notice='<p role="alert">'+e(problem)+' Coverage and new reviews are unavailable.</p>'+
  action('Retry reading view','data-retry-edition')
 const original=lines?'<h3>Original TeX · statement</h3><pre>'+e(lines.slice(c.line-1,c.end).join('\n'))+'</pre>':''
 const host=$('reading').classList.contains('flow')?$('reader'):$('paper')
 host.innerHTML='<div class="paperInner"><h1>'+e(c.title)+'</h1>'+notice+original+'</div>'
 host.scrollTop=0
 $('step').innerHTML=notice
 $('content').innerHTML=action('Next argument →','data-next')
 $('coverage').setAttribute('aria-pressed','false')
 packet=null
}
function reviewKey(id,clause){
 return storage+b.sha+'/'+c.id+'/'+terms[id].sha+(clause?'/clause-v1/'+clause:'')
}
function description(id,clause){
 const term=terms[id]
 return {clause,clauseText:clause?clauseText($('reader'),clause):undefined,
  name:term.name,article:b.file,claim:c.id,moduleHash:term.hash,path:term.path,packetHash:term.sha,
  source:term.source,line:term.at,excerpt:term.quote,claimScope:c.scope,termScope:term.scope,
  interpretation:clause?clauseGuide(clause):undefined}
}
function notes(id,clause){
 return linkNotes(reviewKey(id,clause),()=>description(id,clause))
}
function verdict(id,clause){
 return judgment(notes(id,clause))
}
function anchors(id){
 if(!$('reading').classList.contains('flow'))return []
 return [...$('reader').querySelectorAll('[data-links]')].filter(el=>el.dataset.links.split(',').includes(String(id)))
}
function isSelected(el){
 return el.dataset.links===s.phrase&&el.dataset.clause===s.clause
}
function clauseMark(key){
 return $('reading').classList.contains('flow')&&$('reader').querySelector('[data-clause="'+key+'"]')
}
function showGuideClause(key,keepPosition=false){
 const mark=clauseMark(key)
 if(!mark)return
 $('dialog').close()
 panel('article')
 showCoverage=true
 paint()
 mark.scrollIntoView({block:'center'})
 mark.focus({preventScroll:true})
 const phrase=mark.dataset.links
 const ids=phrase.split(',').map(Number)
 if(keepPosition&&ids.includes(s.id)){
  change({phrase,clause:key,view:'tree',route:s.route||t.path,locate:'clause'})
 }else change({id:ids.includes(s.id)?s.id:ids[0],phrase,clause:key,view:'read',route:''})
}
function clauseGuide(key){
 const item=[...clauses,...crossingClauses].find(x=>x.key===key)
 return item?'<div class="clauseGuide"><b>'+e(item.title)+'</b><p>Editorial reading · '+e(item.scope)+'</p></div>':''
}
function reviewCounts(ids,clause){
 const results=ids.map(id=>verdict(id,clause))
 return {count:results.filter(x=>!['Needs review','Unreviewed'].includes(x)).length,
  verified:results.filter(x=>x==='Verified by reviewer').length,
  mixed:results.filter(x=>x==='Verdicts differ').length,
  disputed:results.filter(x=>x==='Disputed').length}
}
function clauseRows(){
 const items=clauseMark('root')?clauses:clauseMark('expansion')?crossingClauses:[]
 return items.map(({key,title})=>{
  const mark=clauseMark(key)
  const ids=mark.dataset.links.split(',').map(Number)
  return {key,title,level:mark.dataset.level,ids,...reviewCounts(ids,key)}
 })
}
function reviewSummary(rows){
 const groups=rows.length?rows:[{ids:c.ids,...reviewCounts(c.ids)}]
 const sum=k=>groups.reduce((n,row)=>n+row[k],0)
 const total=groups.reduce((n,row)=>n+row.ids.length,0)
 const count=sum('count')
 let text=count+'/'+total+(rows.length?' clause':' declaration')+' links reviewed'
 if(count)text+=' · '+sum('verified')+' marked verified'
 if(sum('mixed'))text+=' · '+sum('mixed')+' with differing verdicts'
 if(sum('disputed'))text+=' · '+sum('disputed')+' disputed'
 return text
}
function clauseIndex(){
 const rows=clauseRows()
 if(!rows.length)return ''
 const buttons=rows.map(({key,title,level,ids,count,mixed,disputed})=>{
  return action('<b>'+title+'</b><small>'+labels[level]+' · '+count+'/'+ids.length+' reviewed'+(mixed?' · Verdicts differ':'')+(disputed?' · Disputed':'')+'</small>','data-open-clause="'+key+'"','termRow')
 }).join('')
 return '<h3>'+reviewSummary(rows)+'</h3>'+buttons+'<h3>Declaration links</h3>'
}
function linkedClauses(){
 return [...clauses,...crossingClauses].filter(({key})=>{
  const mark=clauseMark(key)
  return mark&&mark.dataset.links.split(',').includes(String(s.id))
 })
}
function passagePicker(){
 const items=linkedClauses()
 if(!items.length)return
 const path=$('finder')?.querySelector('.termTree .active')?.dataset.route
 const rows=items.map(({key,title})=>{
  const mark=clauseMark(key)
  const scope=packet&&clauseScope(key,s.id,packet,t)
  const match=path&&packet&&(scope?.route===path?scope.position:crossingUse(packet,t,key,path))
  const reviews=notes(s.id,key)
  return '<section class="passageChoice">'+
   (match?'<small>Current Lean position · '+e(match)+'</small>':'')+
   action('<b>'+e(title)+'</b><span>'+e(linkRole(mark,s.id))+' · '+e(judgment(reviews))+'</span>',
          'data-passage-key="'+key+'"'+(key===s.clause?' aria-current="true"':''),'passageLink')+
   (reviews.length?'<details><summary>Local notes · '+reviews.length+'</summary>'+
    reviews.map(r=>'<p><b>'+e(r.reviewer)+' · '+e(r.status)+'</b><br>'+e(r.reason)+'</p>').join('')+'</details>':'')+
   '</section>'
 }).join('')
 modal('Linked passages · '+c.number,'<h3>'+e(t.title)+'</h3>'+
  '<p>Choose a passage to see it in the article. Each verdict concerns the link to this declaration. Reviewer identity and independence are unverified.</p>'+
  '<div id="linkedPassages">'+rows+'</div>'+
  '<p>Whole declaration link · '+e(verdict(s.id))+'</p>')
 for(const button of $('linkedPassages').querySelectorAll('[data-passage-key]')){
  const mark=clauseMark(button.dataset.passageKey)
  const preview=document.createElement('span')
  preview.className='passageQuote'
  const range=document.createRange()
  const marks=$('reader').querySelectorAll('[data-clause="'+button.dataset.passageKey+'"]')
  range.setStartBefore(mark)
  range.setEndAfter(marks[marks.length-1])
  preview.append(range.cloneContents())
  for(const copy of preview.querySelectorAll('[data-links]'))copy.replaceWith(...copy.childNodes)
  button.querySelector('b').after(preview)
 }
}
function selectPassage(key){
 if(!linkedClauses().some(item=>item.key===key))return
 const mark=clauseMark(key)
 $('dialog').close()
 panel('article')
 clickedMark=mark
 showCoverage=true
 paint()
 mark.focus({preventScroll:true})
 mark.scrollIntoView({block:'center'})
 if(!isSelected(mark))change({phrase:mark.dataset.links,clause:key,locate:'clause'})
}
function linkRole(mark,id){
 if(mark.dataset.clause==='branches'){
  if(terms[id].name==='JacobiFull.first_phase_pair')return 'Consequence · phase pair'
  if(terms[id].name==='JacobiFull.first_phase_count')return 'Consequence · phase count'
 }
 return labels[mark.dataset.level]
}
function paint(){
 $('coverage').setAttribute('aria-pressed',String(showCoverage))
 $('reader').classList.toggle('covered',showCoverage)
 $('reader').querySelector('.legend button').textContent=clauseMark('expansion')?'3 proof steps · 4 links ↗':clauseMark('root')?'7 clauses · 3 matches · 3 related · 1 conditional ↗':config.guides&&c.id==='thm:first'?'Clause map unavailable · source links only ↗':level(c)+(c.ids.length?' · '+c.ids.filter(id=>anchors(id).length).length+'/'+c.ids.length+' results located ↗':'')
 const seen=new Set()
 for(const el of $('reader').querySelectorAll('[data-links]')){
  let ids=el.dataset.links.split(',').map(Number)
  el.classList.toggle('selectedLink',s.phrase?isSelected(el):ids.includes(s.id))
  el.title=showCoverage?ids.map(id=>linkRole(el,id)+' · '+terms[id].title+' — '+verdict(id,el.dataset.clause)).join(' / '):''
  const group=(el.dataset.clause||'')+'/'+el.dataset.links
  if(showCoverage&&!seen.has(group)){
    el.tabIndex=0;el.setAttribute('role','button');seen.add(group)
  }else{el.removeAttribute('tabindex');el.removeAttribute('role')}
 }
}
function coverageList(ids=c.ids,kind='',clause){
 let title=kind?(kind==='selection'?'Selected text':labels[kind])+' · '+ids.length+(ids.length===1?' result':' results'):'Coverage · '+c.number
 if(clause==='branches'&&kind!=='selection')title='Inverse formula and consequences'
 let rows=ids.map(id=>{
  const x=terms[id],marks=anchors(id).filter(el=>!clause||el.dataset.clause===clause)
  const label=marks.length?[...new Set(marks.map(m=>linkRole(m,id)))].join(' / '):'Exact excerpt'
  return action('<b>'+e(x.title)+'</b><small>'+label+' · L'+x.at+' · '+e(verdict(id,clause))+'</small><span>'+e(x.scope)+'</span>','data-locate="'+id+'"'+(clause?' data-open-clause="'+clause+'"':''),'termRow '+(id===s.id?'chosen':''))
 }).join('')
 let empty=ids.length?'':'<p><b>No inline link in this selection.</b> This leaves its status unknown. '+action('See all results for this statement','data-list')+'</p>'
 modal(title,empty+'<h3>'+e(c.title)+'</h3><p>'+e(c.scope)+'</p><p>The archive records a Lean reference for each result. Open one to check its packet and reference path. This check cannot establish that the prose follows. A source link locates a passage. A clause match is an editorial interpretation. Related results may cover only part of a claim. Unmarked text has no precise highlight here.</p><p>Each link counts once. Marked verified means all saved local judgments on that link agree on verification. Differing verdicts remain unresolved. Reviewer identities and independence are unverified.</p>'+(kind?clauseGuide(clause):clauseIndex())+rows)
 if(clause==='cut'&&clauseMark('cut'))$('modal').firstElementChild.after(cutConverse())
 if(ids.length)passageReviews($('modal').firstElementChild,b,c,kind?new Set(ids.map(id=>terms[id].name)):null,clause,reopenPosition)
}
function locate(id,wholeLink=false){
 panel('article')
 showCoverage=true
 if(!(wholeLink&&s.phrase)&&id===s.id&&c.kind!=='passage'&&s.format==='read'&&s.focus==='claim'&&s.mode!=='article'){
   paint();reveal()
 }else change({id,focus:'claim',format:'read',mode:s.mode==='article'?'lean':s.mode,route:'',view:s.view,locate:'yes'})
}
function reveal(){
 panel('article')
 if(!t)return
 const mark=anchors(s.id).find(el=>!s.phrase||isSelected(el))
 if(!mark||!$('reading').classList.contains('flow')){textEvidence();return}
 mark.scrollIntoView({block:'center',inline:'nearest'})
}
// One coverage link can occur in several separate passages.
let clickedMark
function passagePreview(marks){
 if(!clickedMark?.isConnected)clickedMark=null
 const start=marks.includes(clickedMark)?clickedMark:marks[0]
 if(!start)return
 const group=new Set(marks)
 const adjacent=(mark,direction)=>{
  let node=mark[direction]
  if(node?.nodeType===3&&!/[\p{L}\p{N}]/u.test(node.data))node=node[direction]
  return group.has(node)?node:null
 }
 let first=start
 while(adjacent(first,'previousSibling'))first=adjacent(first,'previousSibling')
 const preview=document.createElement('button')
 preview.id='passagePreview'
 preview.title='Return to this passage'
 const excerpt=document.createElement('span')
 let length=0
 for(let mark=first;mark;mark=adjacent(mark,'nextSibling')){
  const math=mark.querySelector('.katex')
  if(length>=140){excerpt.append('…');break}
  if(math){
   const source=math.querySelector('annotation')?.textContent
   if(source?.length>45)excerpt.append(source.length>100?source.slice(0,100)+'…':source)
   else excerpt.append(math.cloneNode(true))
   length+=source?.length||16
  }else{
   const text=mark.textContent
   excerpt.append(text.length>160?text.slice(0,160)+'…':text)
   length+=text.length
  }
  if(mark.nextSibling?.nodeType===3&&adjacent(mark,'nextSibling'))excerpt.append(mark.nextSibling.data)
 }
 const label=document.createElement('span')
 label.textContent='Return to text ↗'
 preview.append(excerpt,label)
 preview.onclick=()=>{
  panel('article')
  showCoverage=true
  paint()
  start.scrollIntoView({block:'center',inline:'nearest'})
  if(!start.hasAttribute('tabindex')){
   start.tabIndex=-1
   start.addEventListener('blur',()=>{if(start.tabIndex===-1)start.removeAttribute('tabindex')},{once:true})
  }
  start.focus({preventScroll:true})
 }
 $('witness').before(preview)
}
function chooseLink(el){
 const ids=el.dataset.links.split(',').map(Number)
 if(s.mode==='article')return coverageList(ids,el.dataset.level,el.dataset.clause)
 clickedMark=el
 if(matchMedia('(max-width:960px)').matches)panel('evidence')
 const id=ids.includes(s.id)?s.id:ids[0]
 const phrase=el.dataset.links
 if(s.id===id&&isSelected(el)&&s.view==='read'){
  $('passagePreview')?.remove()
  $('content').querySelector('.passageReviews')?.remove()
  passageReviews($('witness'),b,c,new Set(ids.map(id=>terms[id].name)),s.clause,reopenPosition)
  passagePreview(anchors(id).filter(isSelected))
  showEvidence()
 }
 else change({id,phrase,clause:el.dataset.clause||'',view:'read',route:''})
}
function showEvidence(){
 $('evidence').scrollTop=0
 if(s.phrase&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
  $('content').animate({backgroundColor:['#dceeff','transparent']},{duration:650})
}
$('reader').addEventListener('keydown',ev=>{
 const el=ev.target.closest('[data-links]')
 if(el&&showCoverage&&['Enter',' '].includes(ev.key)){ev.preventDefault();chooseLink(el)}
})
$('reader').addEventListener('click',ev=>{
 const el=ev.target.closest('[data-links]')
 if(el&&showCoverage&&getSelection().isCollapsed)chooseLink(el)
})
$('coverage').onclick=()=>{
 if(!$('reading').classList.contains('flow'))return coverageList()
 showCoverage=!showCoverage;paint()
}
function key(){return reviewKey(s.id,s.clause)}
async function inspectSign(record){
 if(record&&!$('reader').querySelector('[data-sign]')){
  const trail=record.fromFinder||record.fromSearch?rememberCitation($('reader'),s.book,s.claim,b.sha,null,'#'+new URLSearchParams(s)):[]
  history.pushState({readingPath:trail},'','#book=1&claim=4&id=739&mode='+s.mode)
  panel('article')
  await render()
 }
 const book=books[1]
 const lines=await checkedSource(book).catch(()=>null)
 if(!lines||s.book!==1||s.claim!==4||!$('reader').querySelector('[data-sign]'))
  return modal('Guide unavailable','The manuscript edition could not be matched.')
 foldSign(modal,terms,book,lines,record,()=>panel('article'))
}
async function reopenPosition(record){
 $('dialog').close()
 const target=record.target
 const trail=()=>(record.fromSearch||record.fromPassage)?rememberCitation($('reader'),s.book,s.claim,b.sha,null,'#'+new URLSearchParams(s)):[]
 const inlineStep=stepGuides.some(spec=>spec.guide===target.guide)
 if(inlineStep||['incidence','clock','winding'].includes(target.guide)){
  const location=inlineStep?stepLocation(target,terms):target.guide==='incidence'?incidenceLocation(target):inversionLocation(target,terms)
  if(!location)return modal('Review unavailable','The saved position does not match the current proof edition.')
  history.pushState({readingPath:trail()},'','#'+new URLSearchParams({...location,mode:s.mode==='article'?'lean':s.mode}))
  panel('evidence')
  const next=sequence+1
  await render(record)
  if(sequence!==next)return
  const summary=document.querySelector(record.fromSearch?'#finder .positionReview > summary':'#finder .positionReview[open] > summary')
  if(!summary)return modal('Review unavailable','The manuscript or the saved use could not be matched. No review was applied.')
  summary.focus({preventScroll:true})
  summary.scrollIntoView({block:'center'})
  return
 }
 if(target.guide==='foldSign')return inspectSign(record)
 const guide=new Map(Object.entries({roots,continuity,branches,extrema})).get(target.guide)
 if(guide&&!(s.book===0&&s.claim===3&&clauseMark('root'))){
  const hash='#book=0&claim=3&id=591&mode='+s.mode
  history.pushState({readingPath:trail()},'',hash)
  panel('article')
  await render()
 }
 if(!guide||!clauseMark('root'))return modal('Review unavailable','The manuscript edition or proof guide could not be matched.')
 guide(modal,key=>showGuideClause(key,record.fromFinder),record)
}
function referenceStatus(message,failed=false){
 $('referenceStatus').toggleAttribute('data-failed',failed)
 $('referenceStatus').textContent=message
 const review=$('reviewReference')
 if(review?.dataset.sequence===String(sequence)){
  review.textContent=message
  review.toggleAttribute('data-failed',failed)
 }
}
function reviews(){
 const entries=readReviews()
 const listing='<h3>Local reviews · '+entries.length+'</h3>'+entries.map(x=>action(e(x.status+' · '+(x.clause?x.clause+' · ':'')+x.reviewer+' · '+x.name),'data-return="'+e(x.url)+'"','termRow')).join('')+'<button id="export">Export reviews</button>'
 function attachList(){
  if(config.guides){
  const compare=document.createElement('a')
  compare.href='review-comparison.html'
  compare.target='_blank'
  compare.rel='noopener'
  compare.textContent='Compare two guide review files ↗'
  $('modal').prepend(compare)
  }
  reviewIndex($('modal'),reopenPosition)
  $('export').onclick=()=>{let a=document.createElement('a');a.download=config.key+'-reviews.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(entries,null,2)]));a.click();URL.revokeObjectURL(a.href)}
 }
 if(!$('referenceStatus')){
  modal('Saved reviews','<p>New reviews require a matched manuscript view.</p>'+listing)
  return attachList()
 }
 const target=description(s.id,s.clause)
 const initialKey=key()
 const history=notes(s.id,s.clause)
 const previous=history.map(r=>'<blockquote><strong>'+e(r.status)+'</strong><p>'+e(r.reviewer)+' · '+e(r.reason)+'</p><small>'+e(r.date)+'</small></blockquote>').join('')
 const older=entries.filter(r=>r.key===initialKey&&!history.includes(r))
 const archived=older.length?'<details><summary>Earlier or unmatched reviews · '+older.length+'</summary><p>These are excluded from the current verdict because the stored context differs or is incomplete.</p>'+
  older.map(r=>'<p>'+e(r.status+' · '+r.reviewer+' · '+r.reason)+'</p>').join('')+'</details>':''
 const excerpt=s.clause?clauseText($('reader'),s.clause):''
 const selected=excerpt?clauseGuide(s.clause)+'<pre>'+e(excerpt)+'</pre>':''
 const inspectedPath=document.querySelector('#finder .termTree .active')?.dataset.route||null
 const routes='<details><summary>Reference paths for this review</summary>Archived reference<code>'+e(t.path)+'</code>'+
  (inspectedPath?'Selected position<code>'+e(inspectedPath)+'</code>':'No position selected in the term viewer.')+'</details>'
 modal('Review the correspondence','<h3>'+e(c.title)+'</h3>'+selected+'<p>'+e(t.name)+'</p><p>'+e(t.scope)+'</p>'+
  '<p id="reviewReference" role="status" data-sequence="'+sequence+'">'+e($('referenceStatus').textContent)+'</p>'+
  (s.mode==='article'?'<button id="checkReview">Check selected Lean reference</button>':'')+
  axiomPanel+'<details><summary>Indexed manuscript excerpt · L'+t.at+'</summary><pre>'+e(t.quote)+'</pre></details>'+
  '<p>Compare the hypotheses and conclusion with the passage. This judgment covers the manuscript link to this declaration. The selected proof position is a bookmark.</p>'+routes+
  '<h3>Current link · '+e(judgment(history))+'</h3>'+previous+archived+
  '<form id="form"><label>Reviewer<input required name="reviewer" maxlength="100"></label>'+
  '<label>Verdict<select name="status" required><option value="">Choose a verdict</option>'+statuses.map(x=>'<option>'+x+'</option>').join('')+'</select></label>'+
  '<label>Reason and remaining assumptions<textarea required name="reason" maxlength="5000"></textarea></label>'+
  '<button class="primary">Add local review</button><p role="status"></p></form>'+
  listing)
 showAxioms($('modal').querySelector('.axioms'),t.name,indexDigest)
 $('reviewReference').toggleAttribute('data-failed',$('referenceStatus').hasAttribute('data-failed'))
 attachList()
 const check=$('checkReview')
 if(check){
  const serial=sequence
  check.onclick=async()=>{
   if(serial!==sequence)return
   check.disabled=true
   referenceStatus('Checking selected reference…')
   request?.abort()
   const current=request=new AbortController()
   try{
    await fetchTerm(s.id,t,current.signal)
    if(serial===sequence&&request===current)referenceStatus('Selected reference matched · Prose requires review')
   }catch{
    if(serial===sequence&&request===current)referenceStatus('Selected reference could not be checked',true)
   }finally{
    check.disabled=false
   }
  }
 }
 const form=$('form')
 form.onsubmit=event=>{
  event.preventDefault()
  const message=form.querySelector('[role=status]')
  const reviewer=form.elements.reviewer.value.trim(),reason=form.elements.reason.value.trim()
  const status=form.elements.status.value
  if(!reviewer||!reason||!statuses.includes(status)){
   message.textContent='Enter a reviewer, verdict and reason.'
   return
  }
  if(key()!==initialKey||!$('referenceStatus')){
   message.textContent='The selected link changed. Reopen the review from the intended passage.'
   return
  }
  try{
   saveReview({...target,reviewer,status,reason,key:initialKey,url:location.hash||'#'+new URLSearchParams(s),inspectedPath})
  }catch{
   message.textContent='Unable to save on this browser. Your draft is still here.'
   return
  }
  $('dialog').close()
  render()
 }

}
function written(){
 if(!c.cites)return ''
 let refs=Object.entries(c.cites),uses=c.used
 let q=c.proof&&config.pdf!==false?action((c.assembled?'See synthesis':'Read proof')+' · L'+c.proof[0],'data-written'):c.status==='open'?'<p>Open conjecture. The linked proofs use additional assumptions.</p>':''
 return '<details class="written"><summary>Written argument · '+refs.length+' links</summary>'+q+
 refs.map(([j,line])=>statement(s.book,+j)+'<small>Source L'+line+'</small>').join('')+
 (uses.length?'<h4>Used in</h4>'+uses.map(j=>statement(s.book,j)).join(''):'')+
 '<p>References in the written argument. '+(remarks.references?e(remarks.references)+' ':'')+'A citation may provide context. Use the proof term for compiled uses.</p></details>'
}
function proof(scope){
 const history=notes(s.id,s.clause)
 let html=(s.view==='read'&&scope?scope.html:'')+'<div class="tabs">'+[['read','Mathematics'],['lean','Lean source'],['tree','Proof term']].map(([id,title])=>action(title,'data-view="'+id+'"',s.view===id?'active':'')).join('')+'</div>'
 html+='<h3 aria-live="polite">'+e(t.title)+'</h3><p class="scope">'+e(t.scope)+'</p>'
 html+=axiomPanel
 if(t.name==='JacobiConcrete.open_and_edge_Q_positive'&&$('reader').querySelector('[data-sign]')){
   html+='<div class="why"><small>One lemma, two calls</small>'+
    '<p>The interior uses p₀ &lt; p &lt; p₁. The edge needs 2E &lt; K at p₁.</p>'+
    action('Compare both calls →','data-sign')+'</div>'
 }
 if(s.view==='read'){
   html+='<details><summary>Formal assumptions and conclusion</summary>'+signature(packet.lean)+'<div class="inputTrace" id="statementInputs"></div></details>'
   html+=stepGuide(packet,t)
   if(s.id===842&&readingPath().at(-1)?.pair)html+=action('Return to the crossing argument →','data-caller')
   if(!scope&&s.clause!=='cut')html+=clauseGuide(s.clause)
   if(s.clause==='root'||s.clause==='time')html+=rootButton
   if(s.clause==='branches')html+=branchButton
   if(s.clause==='extrema')html+=extremaButton
   if(s.clause==='continuity'&&s.id===590)html+=continuityButton
   html+=kernelStep(t,packet)
   if(clauseMark('expansion'))html+=crossingStep(packet,t,s.clause)
   if(s.clause==='cut')html+=cutStep(packet,t)
   html+='<div class="why"><small>Archived reference'+foldBranchLabel(t,packet,t.path)+'</small><p>'+e(index.has(t.dep)?terms[index.get(t.dep)].title:t.dep)+'</p>'+action('Inspect occurrence →','data-route="'+t.path+'"')+'</div>'
 }else if(s.view==='lean'){
   html+='<a href="lean/'+t.module.split('.').at(-1)+'.lean" target="_blank">'+e(t.module)+' · L'+t.line+' ↗</a><pre>'+e(packet.lean)+'</pre>'
 }else{
   html+=linkedClauses().length>1?action('Choose passage ↗','data-passages','showPassage'):action('Show passage ↗','data-locate="'+s.id+'"','showPassage')
   html+='<div id="finder"></div>'
 }
 html+='<div class="status"><span>Packet hash and cited constant match the archive</span>'+action('Manuscript link · '+e(history.length?judgment(history):'No human review recorded')+' ↗','data-review')+'</div>'
 for(const rec of history){
  html+='<p>'+e(rec.status)+' · '+e(rec.reviewer)+' · '+e(rec.reason)+'</p>'
  if(rec.inspectedPath)html+=action('Position saved with review →','data-route="'+e(rec.inspectedPath)+'"')
 }
 html+='<details><summary>Source, hashes and limits</summary><p>'+(config.lean?'Lean '+e(config.lean)+' · m':'M')+'atched the referenced constant at the recorded path in the archived theorem body. This does not certify the surrounding prose or discharge additional hypotheses.</p><code>'+e(t.name)+'<br>'+e(t.path)+'<br>→ '+e(t.dep)+'</code><p>'+e(t.module)+' · L'+t.line+'</p><small>Compiled object SHA-256</small><code>'+t.hash+'</code><small>Expression packet SHA-256</small><code>'+t.sha+'</code><small>Article SHA-256</small><code>'+b.sha+'</code></details>'
 for(let side of ['value','type']){
   let list=Object.entries(t.links[side])
   if(list.length)html+='<details><summary>Indexed '+(side==='value'?'proof':'type')+' references · '+list.length+'</summary>'+list.map(([id,path])=>termRow(+id)+action('Show use'+foldBranchLabel(t,packet,side+path),'data-route="'+side+path+'"')).join('')+'</details>'
 }
 let users=terms.flatMap((x,i)=>s.id in x.links.value?[i]:[])
 if(users.length)html+='<details><summary>Used by · '+users.length+'</summary>'+users.map(i=>termRow(i)).join('')+'</details>'
 return html
}
function textEvidence(){
 let other=books.find(a=>t.source===a.file)
 modal('Manuscript evidence','<h3>'+e(c.title)+'</h3><p>'+e(c.scope)+'</p><p>'+e(t.source)+' · line '+t.at+' · '+e(t.claim)+'</p><pre><mark>'+e(t.quote)+'</mark></pre>'+locations[s.id].filter(([i,j])=>i!==s.book||j!==s.claim).map(([i,j])=>action('Also linked to '+e(books[i].claims.concat(books[i].passages)[j].title),'data-cross="'+i+','+j+'"')).join('')+'<h3>'+e(t.title)+'</h3><p>'+e(t.scope)+'</p><p>Lean occurrence replayed · Human judgment · '+e(verdict(s.id,s.clause))+'</p>'+action('Review this correspondence','data-review')+'<p>'+e(remarks.marker||'The page marker uses nearby typesetting coordinates.')+' The excerpt above is exact.</p><a href="'+other.file+'" download>Download the pinned TeX</a><p>'+other.sha+'</p>'+termRow(s.id))
}
function choosePage(x){select(s.book,b.claims.concat(b.passages).indexOf(x))}
async function retryReference(){
 const checking=render()
 const current=sequence
 await checking
 if(sequence===current)$('proof').querySelector('button')?.focus({preventScroll:true})
}
async function render(requestedReview){
 let serial=++sequence
 request?.abort()
 request=null
 packet=null
 $('inspect').hidden=true
 const args=Object.fromEntries(new URLSearchParams(location.hash.slice(1)))
 s={book:+args.book||0,claim:args.claim==null?(story[+args.book||0]?.start??3):+args.claim,id:+args.id,mode:args.mode||'geometry',format:args.format||'read',view:args.view||'read',route:args.route||'',focus:args.focus||'claim',explore:/^[0-3]$/.test(args.explore)?args.explore:'',refs:config.references&&args.refs==='1'&&(/^[0-3]$/.test(args.explore)||phone.matches)?'1':'',fact:args.refs==='1'&&/^[\w.-]{1,80}$/.test(args.fact)?args.fact:''}
 b=books[s.book]||books[0];s.book=books.indexOf(b)
 let all=b.claims.concat(b.passages)
 if(!all[s.claim])s.claim=story[s.book].start
 c=all[s.claim]
 if(!c.ids.includes(s.id))s.id=c.ids.find(k=>terms[k].name.endsWith('.'+preferred[s.book]))??c.ids[0]
 t=terms[s.id]

 if(s.mode==='article'||(s.mode!=='geometry'&&main.dataset.panel==='map'))panel('article')
 else panel(main.dataset.panel)
 if(!['geometry','article','lean'].includes(s.mode))s.mode='geometry'
 $('book').value=s.book;document.querySelector('main').dataset.mode=s.mode
 document.querySelectorAll('[data-mode]').forEach(x=>x.classList.toggle('active',x.dataset.mode===s.mode))
 chapter=groupFor(s.book,s.claim)
 let group=story[s.book].groups[chapter],at=tour.findIndex(([i,j])=>i===s.book&&j===s.claim)
 const outlineKey=s.book+'-'+s.claim
 if($('outline').dataset.key!==outlineKey){
  $('outline').dataset.key=outlineKey
  $('outline').innerHTML=outline()
  $('outline').scrollTop=0
  let picked=$('outline').querySelector('.chosen')
  if(picked)$('outline').scrollTop=Math.max(0,picked.offsetTop-110)
 }
 updateGeometry(serial,all)
 $('content').replaceChildren()
 $('step').replaceChildren()
 let primary=!!t&&s.focus==='proof',source=primary?books.find(x=>x.file===t.source):b
 let position=s.focus==='written'&&c.proof?c.proof[1]:primary?t.spot:c.spot
 let pageKey=source.file+position.join('-')
 if(config.pdf===false){s.format='read';s.focus='claim'}
 let reflow=s.format==='read'&&c.kind!=='passage'&&s.focus==='claim'
 $('reading').classList.toggle('flow',reflow)
 const caller=readingPath().at(-1)
 const back=$('returnPath')
 back.hidden=!caller||books[caller.book]?.sha!==caller.edition
 if(!back.hidden){
  const sourceClaim=books[caller.book].claims[caller.claim]
  back.innerHTML=action('← Return to '+e(sourceClaim.number+' · '+sourceClaim.title),'data-caller')
 }
 $('format').textContent=reflow?'Full page':'Reading view'
 $('format').disabled=c.kind==='passage'
 // An atlas may come without the article's PDF.
 $('format').hidden=$('pdf').hidden=config.pdf===false
 $('pdf').href=source.file.replace('.tex','.pdf')+'#page='+position[0]
 $('coverage').disabled=true
 if(reflow){
  let key=s.book+'-'+s.claim
  const newArticle=$('reader').dataset.key!==key
  if(newArticle){
    $('reader').dataset.key=''
    $('reader').textContent='Loading argument…'
    const {fragment,lines,problem}=await readingEdition(b,c,key)
    if(serial!==sequence)return
    if(problem)return unavailableEdition(problem,lines)
    const [edition,guide,winding,clock,kernel,rotation,slope]=await Promise.all([
     matchesEdition(fragment,lines,b,c.id),foldGuide(s.book,s.claim,fragment,lines,books),
     windingGuide(b,s.claim,terms,history.state?.origin?.windingWindow??caller?.windingWindow),
     clockGuide(b,c,fragment,terms,history.state?.origin?.sliceHeight??caller?.sliceHeight),
     kernelGuide(b,c,fragment,terms[155]),
     rotationGuide(b,c,fragment,terms,history.state?.origin?.turns??caller?.turns),
     slopeGuide(b,c,fragment,terms)
    ])
    if(clock||winding)await attachInversionReviews(clock||winding,b,terms,lines)
    if(serial!==sequence)return
    $('reader').dataset.key=key
    let idea=steps[c.id]||group[2]
    $('reader').innerHTML='<div class="paperInner"><div class="kicker">'+e(story[s.book].title)+' &nbsp; / &nbsp; '+c.number+'</div><h1>'+e(c.title)+'</h1><p class="question">'+e(story[s.book].question)+'</p><div id="callerUse"></div><p class="guide">'+e(idea)+'</p><button class="strategy" data-strategy>Proof strategy &amp; references →</button><div class="legend"><button data-list>'+e(level(c))+' ↗</button><span>Linked</span><span>Selected</span>'+(config.guides&&c.id==='thm:first'?'<span>Conditional</span><span>Related</span>':'')+'</div><div class="prose">'+fragment+'</div><div class="continue">'+(t?action('See Lean evidence','data-mode="lean"'):'')+action('Next argument →','data-next')+'</div></div>'
    annotateClaim($('reader').querySelector('.prose'),c,terms,lines,edition)
    if(clauseMark('continuity')){
     const guides=document.createElement('div')
     guides.className='guides'
     guides.setAttribute('role','group')
     guides.setAttribute('aria-label','Proof guides')
     guides.innerHTML=rootButton+continuityButton+branchButton+extremaButton
     const labels=['First root','Continuity','Branches','Extrema']
     for(const [i,button] of [...guides.children].entries()){
      button.title=button.textContent.replace(' →','')
      button.textContent=labels[i]
     }
     $('reader').querySelector('.strategy').after(guides)
    }
    const pathGuide=guide||incidenceGuide(s.book,s.claim,books,terms)
    if(pathGuide)$('reader').querySelector('.legend').insertAdjacentHTML('beforebegin',pathGuide)
    if(clock)$('reader').querySelector('.legend').before(clock)
    if(slope)$('reader').querySelector('.legend').before(slope)
    if(kernel)$('reader').querySelector('.legend').before(kernel,rankGuide(c,terms))
    if(rotation)$('reader').querySelector('.legend').before(rotation)
    if(winding)$('reader').querySelector('.legend').before(winding)
    if(clauseMark('expansion'))attachCrossing($('reader'))
    $('reader').scrollTop=0
  }
  $('callerUse').innerHTML=useInCaller(back.hidden?null:caller,c)
  const clause=args.clause||undefined
  if(args.phrase&&anchors(s.id).some(el=>el.dataset.links===args.phrase&&el.dataset.clause===clause)){
   s.phrase=args.phrase
   if(clause)s.clause=clause
  }
  $('coverage').disabled=false
  paint()
  land()
  if(history.state?.origin)panel('article')
  const restored=restoreCitation($('reader'),s.book,s.claim,b.sha)
  if(newArticle&&!restored&&s.clause)clauseMark(s.clause).scrollIntoView({block:'center'})
  readKey=''
 }else if(pageKey!==readKey){
  readKey=''
  try{
   const {read}=await import('./paper.js')
   if(serial!==sequence)return
   await read(source,position,x=>select(books.indexOf(source),source.claims.concat(source.passages).indexOf(x)))
  }catch{
   if(serial!==sequence)return
   return unavailableEdition('The full page could not be matched to the archived PDF and source.')
  }
  if(serial!==sequence)return
  readKey=pageKey
 }
 if(!reflow){
   $('coverage').disabled=false
   $('coverage').setAttribute('aria-pressed','false')
 }
 if(args.locate==='yes'||args.locate==='clause'){
   const url=new URLSearchParams(location.hash.slice(1));url.delete('locate')
   history.replaceState(history.state,'','#'+url)
   reveal()
 }
 if(s.mode==='article'){
  $('step').innerHTML=t?'<small id="referenceStatus">Reference not checked in article mode.</small>':'<small>No Lean theorem is linked to this statement.</small>'
  return
 }
 if(!t){
  $('step').innerHTML='<div class="sectionTitle"><span class="eyebrow">'+e(c.kind)+' '+c.number+'</span>'+action('Next →','data-next')+'</div><h2>'+e(c.title)+'</h2>'
  $('content').innerHTML='<p><b>No Lean theorem is linked to this statement.</b> The article text, its proof and its cross-references are shown. There is no formal evidence to inspect here.</p><details class="idea" open><summary>'+e(group[1])+'</summary><p>'+e(steps[c.id]||group[2])+'</p></details>'+written()
  return
 }
 let special=c.status==='open'?'Open conjecture':c.status==='conditional'?'Conditional on the conjecture':c.kind
 $('step').innerHTML='<div class="sectionTitle"><span class="eyebrow">'+e(special)+' '+c.number+'</span>'+action('Next →','data-next')+'</div><h2>'+e(c.title)+'</h2>'+action((primary?'Passage L'+t.at:'Evidence excerpt')+' · exact text ↗','data-quote')+' '+(s.focus!=='claim'?action('Return to statement','data-main'):action('Locate proof line','data-proof'))
 $('step').innerHTML+='<div><small>'+c.ids.length+' archived references · </small>'+action(reviewSummary(clauseRows()),'data-list')+'</div>'
 let lead=s.claim<b.claims.length?'<details class="idea" '+(s.view==='read'?'open':'')+'><summary>'+e(group[1])+'</summary><p>'+e(steps[c.id]||group[2])+'</p></details>':''
 const linked=s.phrase?s.phrase.split(',').map(Number):c.ids
 const caption=s.phrase?'Selected text':'Evidence'
 $('content').innerHTML='<div class="sectionTitle"><small aria-live="polite">'+caption+' · '+(linked.indexOf(s.id)+1)+' / '+linked.length+'</small>'+action('All steps','data-list')+'</div><select id="witness" aria-label="Proof step">'+linked.map((id,i)=>'<option value="'+id+'" '+(id===s.id?'selected':'')+'>'+(i+1)+'. '+e(terms[id].title)+'</option>').join('')+'</select><div id="proof">Checking expression packet…</div>'+lead+written()+'<details><summary>What is formalized here?</summary><p>'+e(c.scope)+'</p></details>'
 const marks=anchors(s.id).filter(el=>!s.phrase||isSelected(el))
 const note=marks.length?[...new Set(marks.map(m=>linkRole(m,s.id)))].join(' / '):'Source excerpt'
 const linkedCount=linkedClauses().length
 const locateLabel=s.clause?'Show clause':linkedCount>1?'Show first clause':'Show text L'+t.at
 const reviewLabel=linkedCount&&!s.clause?'Whole link':'Human'
 $('step').innerHTML+='<div class="verdict">'+action(note+' · '+locateLabel+' ↗','data-locate="'+s.id+'"')+' · '+
  action(reviewLabel+' · '+e(verdict(s.id,s.clause)),'data-review')+
  (linkedCount?' '+action(linkedCount===1?'Linked passage':linkedCount+' passages','data-passages'):'')+'</div>'
 $('step').insertAdjacentHTML('beforeend','<small role="status" id="referenceStatus">Checking selected reference…</small>')
 if(s.phrase){
  passagePreview(marks)
  if(s.view==='read')passageReviews($('witness'),b,c,new Set(linked.map(id=>terms[id].name)),s.clause,reopenPosition)
  const rest=document.createElement('optgroup')
  rest.label='Other steps in this argument'
  for(const id of c.ids)if(!linked.includes(id))rest.append(new Option(terms[id].title,id))
  if(rest.children.length)$('witness').append(rest)
 }
 $('witness').onchange=event=>{
   const id=+event.target.value
   if(s.phrase&&linked.includes(id))change({id,route:''})
   else if(matchMedia('(max-width:960px)').matches)change({id,route:'',phrase:'',clause:''})
   else locate(id)
 }
 if(s.mode!=='article'&&s.view==='tree'&&args.route&&!args.locate&&!history.state?.origin)panel('evidence')
 showEvidence()
 request=new AbortController()
 try{
  let z=await fetchTerm(s.id,t,request.signal)
  if(sequence!==serial)return
  packet=z
  referenceStatus('Selected reference matched · Prose requires review')
  const scope=s.clause&&clauseScope(s.clause,s.id,z,t)
  $('proof').innerHTML=proof(scope)
  if(scope&&args.returnScope==='yes'){
   const button=$('proof').querySelector('[data-statement]')
   button?.focus({preventScroll:true})
   button?.scrollIntoView({block:'nearest'})
  }
  if(clauseMark('cut'))$('proof').querySelector('.cutSteps')?.after(cutConverse())
  showAxioms($('proof').querySelector('.axioms'),t.name,indexDigest)
  if($('statementInputs'))inputPanel($('statementInputs'),z,t.sha)
  if($('statementInputs'))marginGuide($('statementInputs').parentElement,z,t,args.comparison==='yes')
  const stepsHere=proofSteps(z,t)
  let stepPositions=[]
  if(stepsHere&&reflow){
   const lines=await checkedSource(b)
   if(sequence!==serial)return
   stepPositions=stepTargets(z,t,s.id,b,s.claim,lines)
  }
  const savedStep=args.step||args.cusp
  if(s.view==='read'&&!history.state?.origin&&stepPositions.some(item=>item.path===savedStep))panel('evidence')
  restoreStep($('proof'),z,t,savedStep,stepPositions)
  if($('finder')||s.view==='lean'){
   let annotations,premises,positions=[]
   try{
    if(reflow&&$('reader').querySelector('.incidence')){
     const lines=await checkedSource(b)
     if(sequence!==serial)return
     premises=premisePositions(z,t,b,lines)
     if(premises)positions=premises.targets
    }
    if(clauseMark('root'))annotations=guideLinks(z,t,s.id,b)
    if(s.book===1&&reflow&&[3,4].includes(s.claim)&&$('reader').querySelector('.foldPath')){
     const lines=await checkedSource(b)
     if(sequence!==serial)return
     annotations=guideLinks(z,t,s.id,b,lines)
    }
    if(s.book===2&&reflow)positions=inversionPositions($('reader'),z)
    if(stepsHere)positions=stepPositions
    if(annotations)positions=[...annotations.values()].flat()
   }catch{
    // A guide mismatch must not prevent inspection of the checked term itself.
    annotations=null
   }
   if(s.view==='lean'){
    explanationList($('proof').querySelector('pre'),positions,true)
    return
   }
   const explainCrossing=clauseMark('expansion')&&crossingContext(packet,t,showGuideClause)
   finder($('finder'),packet,t,s.route||t.path,route=>{
    if(s.route===route)return
    s.route=route
    history.pushState({readingPath:readingPath()},'','#'+new URLSearchParams(s))
   },(context,path)=>{
    if(scope){
     const atStatement=scope.route===path
     const label=atStatement?'<b>'+e(scope.position)+'</b>':action('Locate '+e(scope.position),'data-route="'+scope.route+'"')
     context.insertAdjacentHTML('afterbegin','<div class="scopeReturn">'+label+action('Back to the selected clause ↑','data-return-scope')+'</div>')
     if(atStatement)$('finder').querySelector('.termTree .active')?.setAttribute('aria-label',scope.position)
    }
    stepContext(context,stepsHere,path,positions,requestedReview)
    if(explainCrossing)explainCrossing(context,path)
    marginContext(context,z,t,path)
    if(caller?.kernel&&s.id===155&&context.querySelector('.kernelCall')){
     context.querySelector('.kernelCall').insertAdjacentHTML('beforeend',action('Return to the pairings →','data-caller'))
    }
    if(reflow&&$('reader').querySelector('.slopeGuide'))slopeNote(context,z,s.id,t,path,caller)
    rankNote(context,caller,stepsHere,path,$('reader').querySelector('.rankGuide'))
    rotationNote(context,s.id,t,path,caller)
    if(reflow&&$('reader').querySelector('.windingLinks'))windingNote(context,s.id,t,path)
    if(reflow&&$('reader').querySelector('[data-clock]'))clockNote(context,z,s.id,t,path)
    if(s.book===2&&reflow)reviewInversionUse($('reader'),context,z,path,requestedReview,caller,returnToCaller)
    if(premises)explainPremise(context,premises,path,requestedReview)
    callInputs(context,z,t,path,terms,index,indexDigest,request.signal)
    if(caller?.countCall&&s.id===273){
     context.insertAdjacentHTML('beforeend',action('Return to the crossing argument →','data-caller'))
    }
    requestedReview=undefined
    if(annotations)showLinks(context,annotations.get(path),reopenPosition)
    else if(annotations===null)context.insertAdjacentHTML('beforeend','<p>Guide positions unavailable for this edition.</p>')
   },positions)
   if(s.mode!=='article'){
    if($('finder').getClientRects().length){
     const note=$('finder').querySelector('.crossingContext')
     const active=$('finder').querySelector('.termTree .active')
     const start=note&&active?note:$('proof')
     start.scrollIntoView({block:'start'})
     if(note&&active)active.scrollIntoView({block:'nearest'})
     if(active&&scope&&s.route===scope.route&&!args.locate){
      active.focus({preventScroll:true})
      active.scrollIntoView({block:'nearest'})
     }
    }
   }
  }
 }catch(err){
  if(serial!==sequence)return
  if(!packet)referenceStatus('Selected reference could not be checked',true)
  $('proof').innerHTML='<p role="alert">'+e(err.message)+'</p>'+action('Retry reference check','data-retry-reference')
 }
}
document.title=config.name+' · Proof Atlas'
document.querySelector('.division').textContent=config.name
$('book').innerHTML=story.map((a,i)=>'<option value="'+i+'">'+e(part(i)+a.title)+'</option>').join('')
$('book').onchange=event=>select(+event.target.value,story[+event.target.value].start)
$('search').onclick=find;$('review').onclick=reviews;$('close').onclick=()=>$('dialog').close()
$('browse').onclick=()=>{
 modal('Contents · '+story[s.book].title,outline(true))
 $('modal').querySelector('.chosen')?.scrollIntoView({block:'center'})
}
document.addEventListener('keydown',ev=>{if(ev.key==='/'&&!ev.target.matches('input,textarea,select')){ev.preventDefault();find()}})
document.addEventListener('click',ev=>{
 let el=ev.target.closest('button,a[data-pick]');if(!el)return
 if(el.tagName==='A'){
  if(ev.metaKey||ev.ctrlKey||ev.shiftKey||ev.altKey)return
  ev.preventDefault()
 }
 let a=el.dataset
 if('passages'in a)return passagePicker()
 if('passageKey'in a)return selectPassage(a.passageKey)
 if('statement'in a)return change({view:'tree',route:a.statement})
 if('returnScope'in a)return change({view:'read',route:'',returnScope:'yes'})
 if('retryEdition'in a)return render()
 if('retryReference'in a)return retryReference()
 if('caller'in a)return returnToCaller()
 if('roots'in a)return roots(modal,showGuideClause)
 if('branches'in a)return branches(modal,showGuideClause)
 if('extrema'in a)return extrema(modal,showGuideClause)
 if('continuity'in a)return continuity(modal,showGuideClause)
 if('strategy'in a)return modal('Proof strategy · '+c.number,strategy(b,c,story[s.book],story[s.book].groups[chapter],steps,e,!!clauseMark('root')))
 if('sign'in a)return inspectSign()
 if('showPremise'in a){
  panel('article')
  const guide=$('reader').querySelector('.incidence')
  guide.open=true
  guide.querySelector('[data-premise]').focus({preventScroll:true})
  guide.querySelector('[aria-current]').scrollIntoView({block:'center'})
  return
 }
 if('premise'in a){
  panel('evidence')
  $('evidence').scrollTop=0
  return change({...premise(s.claim),view:'tree',mode:s.mode==='article'?'lean':s.mode,phrase:'',clause:''})
 }
 if('slope'in a){
  const trail=rememberCitation($('reader'),s.book,s.claim,b.sha,el,'#'+new URLSearchParams(s))
  panel('evidence')
  return change({...slopePosition(+a.slope),mode:s.mode==='article'?'lean':s.mode},trail)
 }
 if('clock'in a){
  const trail=rememberCitation($('reader'),s.book,s.claim,b.sha,el,'#'+new URLSearchParams(s))
  panel('evidence')
  return change({...clockPosition(+a.clock,terms),mode:s.mode==='article'?'lean':s.mode},trail)
 }
 if('clockBack'in a){
  panel('article')
  const guide=$('reader').querySelector('.clockGap')
  guide.open=true
  guide.querySelector('input').focus({preventScroll:true})
  guide.querySelector('svg').scrollIntoView({block:'center'})
  return
 }
 if('countCall'in a){
  const trail=rememberCitation($('reader'),s.book,s.claim,b.sha,el,'#'+new URLSearchParams(s))
  panel('evidence')
  return change({id:273,view:'tree',route:'value'+terms[273].links.value[847],phrase:'',clause:'',mode:s.mode==='article'?'lean':s.mode},trail)
 }
 if(a.showRank){
  const button=$('reader').querySelector('[data-rank-step="'+a.showRank+'"]')
  if(!button)return
  panel('article')
  button.closest('details').open=true
  button.focus({preventScroll:true})
  button.scrollIntoView({block:'center'})
  return
 }
 if(a.rankStep){
  const step=rankStep(a.rankStep,terms)
  if(!step||!c.ids.includes(step.id))return
  const trail=rememberCitation($('reader'),s.book,s.claim,b.sha,el,'#'+new URLSearchParams(s))
  panel('evidence')
  return change({id:step.id,view:'tree',route:step.route,phrase:'',clause:'',mode:s.mode==='article'?'lean':s.mode},trail)
 }
 if(a.rotation||a.kernel||'pair'in a){
  const id='pair'in a?842:a.kernel?155:Number(a.rotation)
  const route='pair'in a?'':a.kernel==='7'?'value'+'/body'.repeat(14)+'/arg'+'/fn'.repeat(6):terms[id].path
  const trail=rememberCitation($('reader'),s.book,s.claim,b.sha,el,'#'+new URLSearchParams(s))
  panel('evidence')
  return change({id,view:'pair'in a?'read':'tree',route,phrase:'',clause:'',mode:s.mode==='article'?'lean':s.mode},trail)
 }
 if(a.winding){
  const target=windingPosition(+a.winding)
  const trail=rememberCitation($('reader'),s.book,s.claim,b.sha,el,'#'+new URLSearchParams(s))
  panel('evidence')
  return change({...target,route:terms[target.id].path,mode:s.mode==='article'?'lean':s.mode},trail)
 }
 if(a.showWinding){
  panel('article')
  const guide=$('reader').querySelector('.winding')
  guide.open=true
  guide.querySelector('select').focus({preventScroll:true})
  guide.querySelector('.window').scrollIntoView({block:'center'})
  return
 }
 if(a.fold){
  const [book,claim]=a.fold.split(',').map(Number)
  return detour(book,claim,el)
 }
 if('detour'in a){
  $('dialog').close()
  return detour(s.book,+a.detour)
 }
 if(a.pick&&el.closest('.prose')){
  const [book,claim]=a.pick.split(',').map(Number)
  if(book!==s.book||claim!==s.claim)return detour(book,claim,el)
 }
 if(a.panel)return panel(a.panel)
 if('review'in a)return reviews()
 if('intro'in a)return intro()
 if('quote'in a)return textEvidence()
 if('list'in a)return coverageList()
 if('testCrossing'in a){
  panel('article')
  $('crossing').open=true
  $('crossing').querySelector('summary').focus({preventScroll:true})
  $('crossing').scrollIntoView({block:'start'})
  return
 }
 if('cutCite'in a){
  const cite=[...$('reader').querySelectorAll('.proof .citation')].find(x=>x.textContent==='[Sachkov 2010, Theorem 3.3]')
  if(!cite)return
  panel('article')
  cite.tabIndex=-1
  cite.focus({preventScroll:true})
  cite.scrollIntoView({block:'center'})
  return
 }
 if(a.openClause){
  $('dialog').close()
  const mark=clauseMark(a.openClause)
  const id=Number(a.locate||mark.dataset.links.split(',')[0])
  showCoverage=true
  mark.scrollIntoView({block:'center'})
  if(matchMedia('(max-width:960px)').matches)panel('evidence')
  if(s.id===id&&isSelected(mark)&&s.view==='read'&&s.mode!=='article'){paint();return showEvidence()}
  return change({id,phrase:mark.dataset.links,clause:a.openClause,view:'read',route:'',mode:s.mode==='article'?'lean':s.mode})
 }
 if('locate'in a){$('dialog').close();return locate(+a.locate,!!el.closest('#modal'))}
 if(!Object.keys(a).length)return
 $('dialog').close()
 if('return'in a)location.hash=a.return
 if(a.cross){const [book,claim]=a.cross.split(',').map(Number);change({book,claim,focus:'claim',format:'read',locate:'yes'})}
 if(a.pick)select(...a.pick.split(',').map(Number))
 if('term'in a)openTerm(+a.term)
 if('mode'in a){
  panel(el.closest('.continue')?'evidence':'article')
  change({mode:a.mode})
 }
 if('backStep'in a)return change({view:'read',route:'',step:a.backStep})
 if('backComparison'in a)return change({view:'read',route:'',comparison:'yes'})
 if('view'in a)change({view:a.view,route:''})
 if('route'in a)change({route:a.route,view:'tree'})
 if('main'in a)change({focus:'claim'})
 if('written'in a||'proof'in a||'main'in a)panel('article')
 if('written'in a)change({focus:'written'})
 if('proof'in a)change({focus:'proof'})
 if('next'in a){
  let i=tour.findIndex(([book,claim])=>s.book===book&&s.claim===claim)
  if(i>=0)select(...tour[(i+1)%tour.length])
  else select(s.book,(s.claim+1)%(b.claims.length+b.passages.length))
 }
})
$('format').onclick=()=>change({format:$('reading').classList.contains('flow')?'pdf':'read',focus:'claim'})
window.onhashchange=()=>{
 // A guide belongs to the manuscript that opened it.
 if($('dialog').open&&$('modal').querySelector('#roots,#continuity,#branches,#extrema,#foldSign'))$('dialog').close()
 render()
}
// Before this line a tap would have been lost.
document.body.inert=false
render()
