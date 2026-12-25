import {scope,changes} from '../core/audit.mjs'
export const storageKey='value-record:004370:1'
const verdicts=['미검토','승인','보류','오류']
export function readBook(raw,keys,params){
 const b=JSON.parse(raw)
 if(b?.company!=='004370'||b.schema!==1||typeof b.note!=='string'||!Array.isArray(b.history))throw Error('농심 기록 형식 오류')
 if(b.history.some(r=>!r||!keys.includes(r.k)||!verdicts.includes(r.status)||typeof r.date!=='string'))throw Error('이력 형식 오류')
 for(const k of ['memos','decisions','settings']){
  if(!b[k]||typeof b[k]!=='object'||Array.isArray(b[k]))throw Error('기록 누락 '+k)
 }
 for(const [k,v] of Object.entries(b.memos))if(!keys.includes(k)||typeof v!=='string')throw Error('메모 형식 오류')
 for(const [k,r] of Object.entries(b.decisions))if(!keys.includes(k)||!verdicts.includes(r.status)||typeof r.scope!=='string')throw Error('판정 형식 오류')
 for(const [k,v] of Object.entries(b.settings)){
  const spec=Object.hasOwn(params,k)&&params[k]
  if(!spec||!Number.isFinite(v)||v<spec[1]||v>spec[2]||k==='fade'&&!Number.isInteger(v))throw Error('가정 범위 오류 '+k)
 }
 if(b.base&&(!Number.isFinite(b.base.price)||typeof b.base.date!=='string'||!b.base.data||typeof b.base.data!=='object'||!b.base.settings))throw Error('비교 기준 오류')
 return b
}
export function statuses(book,data){
 return Object.fromEntries(Object.entries(book.decisions).map(([k,r])=>[k,r.scope===scope(data,k)?r.status:'재검토']))
}
export function notebook({data,keys,params,engine,refresh}){
 const $=s=>document.querySelector(s)
 let book={schema:1,company:'004370',note:'',memos:{},decisions:{},history:[],settings:{}}
 let locked=false
 try{
  const raw=localStorage.getItem(storageKey)
  if(raw)book=readBook(raw,keys,params)
  else{
   const legacy='ns-5f7a02408bb37b96a1807f84282a4b49c6a9c117fec1d264c326e29ad3c0a750'
   book.memos=JSON.parse(localStorage.getItem(legacy+'-notes')||'{}')
   const old=JSON.parse(localStorage.getItem(legacy)||'{}')
   for(const [k,status] of Object.entries(old))book.decisions[k]={status,scope:'legacy'}
  }
 }catch{locked=true;$('#saved').textContent='기존 기록을 읽지 못했습니다. 자동 저장 중지'}
 function save(){
  if(locked)return
  try{localStorage.setItem(storageKey,JSON.stringify(book));$('#saved').textContent='이 브라우저에 저장됨'}
  catch{$('#saved').textContent='저장 실패 · JSON 백업 필요'}
 }
 function display(){
  $('#journal').value=book.note
  for(const [key,v] of Object.entries(book.settings))$('#form').elements[key].value=v
 }
 function decide(k,status){
  if(!keys.includes(k)||!verdicts.includes(status))return
  const record={status,scope:scope(data,k),date:new Date().toISOString()}
  book.decisions[k]=record
  book.history.push({k,...record})
  save();refresh()
 }
 function exportBook(){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(book,null,2)],{type:'application/json'}))
  a.download='004370-private-'+new Date().toISOString().slice(0,10)+'.json'
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
 $('#journal').oninput=e=>{book.note=e.target.value;save()}
 $('#exportReview').onclick=exportBook
 $('#restore').onchange=async e=>{
  const file=e.target.files[0];e.target.value=''
  if(!file)return
  try{
   const next=readBook(await file.text(),keys,params)
   if(!confirm('현재 메모·판정·가정과 비교 기준을 백업 파일 내용으로 교체할까요?'))return
   if(!locked)localStorage.setItem(storageKey+':prior',JSON.stringify(book))
   localStorage.setItem(storageKey,JSON.stringify(next))
   location.reload()
  }catch(err){alert('복원 실패 · '+err.message)}
 }
 display()
 return {book,save,decide,marks:()=>statuses(book,data),
  diff:()=>book.base?changes(book.base.data,data):[],
  checkpoint(price,settings){
   book.base={price,settings,data,engine,date:new Date().toISOString()}
   save();refresh()
  }}
}
