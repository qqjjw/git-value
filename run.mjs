import {main as model10} from './model10/cli.mjs'
import {autoRun} from './report/batch.mjs'
import {build as report} from './report/build.mjs'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {prepare,analyze} from './nongshim/model.mjs'
import {contract} from './nongshim/contract.mjs'
import {snapshot,changes,validate} from './core/audit.mjs'

const [command='status',company='004370',arg]=process.argv.slice(2)
function run(){
 if(command==='model10')return model10(process.argv.slice(3))
 if(command==='auto')return autoRun(process.argv.slice(3))
 if(command==='report')return report(process.argv.slice(3))
 process.chdir(fileURLToPath(new URL('.',import.meta.url)))
 if(company!=='004370')throw Error('등록된 기업은 농심 004370입니다.')
 const file='nongshim/source.json',src=JSON.parse(fs.readFileSync(file)),data=snapshot(src)
 const missing=validate(src.entries,contract,src.sources??null)
 const years=prepare(src.entries),{v,x,notes}=analyze(years)
 if(!v)throw Error('DCF 산출 불가')
 if(command==='inspect'){
  const list=Object.entries(data).filter(([key])=>key===arg||key.endsWith('/'+arg))
  if(!list.length)throw Error('예시 ▸ node run.mjs inspect 004370 deposit')
  for(const [key,[n,u,label,id,url,[factor,target]]] of list)console.log(key,label,n,u,'→',n*factor,target,id,url)
  return
 }
 if(command==='build'||command==='check'){
  execFileSync(process.execPath,['nongshim/build.mjs',...(command==='check'?['--check']:[])],{stdio:'inherit'})
  report([command==='check'?'--check':'--examples'])
  for(const code of ['chrw','cprt','ottogi'])execFileSync(process.execPath,[code+'/build.mjs',...(command==='check'?['--check']:[])],{stdio:'inherit'})
  if(command==='check')for(const test of ['check','model10','thesis','model10-reference','dcf','desk','audit','review','nongshim','workspace','mapping','input','auto'])execFileSync(process.execPath,['tests/'+test+'.mjs'],{stdio:'inherit'})
  return
 }
 if(command!=='status'&&command!=='diff')throw Error('status | diff | inspect | build | check')
 const ref=arg||'HEAD'
 if(!/^[a-zA-Z0-9][a-zA-Z0-9_./~^-]*$/.test(ref))throw Error('기준 리비전 확인')
 const git=(...args)=>execFileSync('git',args,{encoding:'utf8'})
 const before=JSON.parse(git('show',ref+':'+file)),diff=changes(snapshot(before),data)
 const files=git('diff','--name-only',ref,'--','core','engine','nongshim/contract.mjs','nongshim/model.mjs').trim()
 const gap=years.at(-1).deposit*100/x.shares
 console.log('004370 농심 · FY2025 | 입력',src.entries.length,'| 계정',new Set(src.entries.map(r=>r[1])).size,'| 참고 결측',missing.length,...missing)
 console.log('기본 DCF',Math.round(v.price),'원 | 금융상품 제외',Math.round(v.price-gap),'원 | 검토',notes.join(' · '))
 console.log(ref+' 대비 입력 변경',diff.length,'| 규칙 파일 변경',files||'없음')
 for(const d of command==='diff'?diff:diff.slice(0,8))console.log(d.key,d.kind,JSON.stringify(d.before?.slice(0,2)),'→',JSON.stringify(d.after?.slice(0,2)))
 if(command==='status'&&diff.length>8)console.log('전체 ▸ node run.mjs diff 004370 '+ref)
}
try{run()}catch(e){console.error(e.message);process.exitCode=1}
