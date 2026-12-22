// Each key describes a manuscript/declaration link. Each save has its own storage slot.
import {storage as prefix} from './config.js'
export const statuses=['Needs review','Verified by reviewer','Partial correspondence','Disputed']
let byLink=new Map()

export function readReviews(){
 const records=[]
 let keys
 try{keys=Object.keys(localStorage)}catch{keys=[]}
 for(const slot of keys){
  if(!slot.startsWith(prefix))continue
  try{
   const r=JSON.parse(localStorage.getItem(slot))
   if(!r||!statuses.includes(r.status)||!['reviewer','reason','key','url','date','name'].every(k=>typeof r[k]==='string'))continue
   if(slot!==(r.id?r.key+'/note/'+r.id:r.key))continue
   records.push(r)
  }catch{ /* A broken record must not prevent reading the paper. */ }
 }
 records.sort((a,b)=>b.date.localeCompare(a.date))
 byLink=new Map()
 for(const r of records){
  if(!byLink.has(r.key))byLink.set(r.key,[])
  byLink.get(r.key).push(r)
 }
 return records
}

export function linkNotes(key,describe){
 const candidates=byLink.get(key)
 if(!candidates)return []
 const expected=describe()
 return candidates.filter(r=>Object.entries(expected).every(([k,v])=>r[k]===v))
}

export function judgment(notes){
 const states=new Set(notes.map(r=>r.status))
 if(states.size>1)return 'Verdicts differ'
 return notes[0]?.status||'Unreviewed'
}

export function saveReview(record){
 const id=crypto.randomUUID()
 localStorage.setItem(record.key+'/note/'+id,JSON.stringify({...record,id,date:new Date().toISOString()}))
 readReviews()
}
readReviews()
window.addEventListener('storage',event=>{
 if(event.key===null||event.key.startsWith(prefix))readReviews()
})
