export function check(ok,path){
 if(!ok)throw Error('model10 · '+path)
}
export function number(n,path,min=-Infinity,max=Infinity){
 check(Number.isFinite(n)&&n>=min&&n<=max,path+' 범위/결측')
 return n
}
export function fields(o,path,keys,min=0,max=Infinity){
 for(const k of keys.split(' '))number(o?.[k],path+'.'+k,min,max)
}
export function same(a,b,path){
 check(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-6+1e-10*Math.max(Math.abs(a),Math.abs(b)),path+' 대사 실패 '+a+' / '+b)
}
export const sum=(list,key)=>list.reduce((s,r)=>s+r[key],0)
export const ratio=(a,b)=>b>0?a/b:null
export function ids(obj,path){
 check(obj&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).length,path+' 목록 필요')
 const keys=Object.keys(obj)
 for(const k of keys)check(/^[a-zA-Z][a-zA-Z0-9_]*$/.test(k)&&!(k in Object.prototype),path+'.'+k)
 return keys
}
export function matching(o,keys,path){
 check(ids(o,path).length===keys.length&&keys.every(k=>Object.hasOwn(o,k)),path+' ID 불일치')
}
