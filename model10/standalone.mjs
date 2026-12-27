// 정적 모듈의 상대 경로를 import map 키로 바꿔 같은 엔진을 오프라인에서도 실행한다.
import fs from 'node:fs'
import path from 'node:path'
const read=file=>fs.readFileSync(new URL(file,import.meta.url),'utf8')
export function standalone(input,choice,source){
 const imports={}
 function include(file){
  const key='model/'+file.replace('../','shared/')
  if(!imports[key]){
   const code=read(file).replace(/from '([.][^']+\.mjs)'/g,(_,ref)=>
    "from '"+include(path.posix.join(path.posix.dirname(file),ref))+"'")
   imports[key]='data:text/javascript;base64,'+Buffer.from(code).toString('base64')
  }
  return key
 }
 const entry=include('viewer.mjs')
 const payload=JSON.stringify({input,choice,source}).replaceAll('<','\\u003c')
 return read('index.html')
  .replace('<script defer src="../contents.js"></script>','')
  .replace('<link rel="stylesheet" href="viewer.css">',()=>'<style>'+read('viewer.css')+'</style>')
  .replace('<script type="module" src="viewer.mjs"></script>',()=>
   '<script type="application/json" id="payload">'+payload+'</script>'+
   '<script type="importmap">'+JSON.stringify({imports})+'</script>'+
   '<script type="module">import "'+entry+'"</script>')
}
