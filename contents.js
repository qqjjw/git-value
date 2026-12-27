(() => {
  // 공개 보고서만 등록한다. 경로는 GitHub Pages 프로젝트 루트 기준이다.
  const pages = [
    ['model10/', '10년 통합 모델', '가상 복합기업 · 10년 실적과 10년 추정 · 가정 변경과 검증'],
    ['ottogi/', '오뚜기', '10년 재무제표 · 현금창출력과 DCF'],
    ['cprt/', 'Copart', '현금창출력 비교와 DCF · AI 위험 별도 평가'],
    ['cprt/audit.html', 'Copart · 재무 검토', 'CPRT · WM · RSG 원자료와 매핑'],
    ['chrw/', 'C.H. Robinson', '화물중개 사업과 DCF · PER 보조 분석'],
    ['chrw/audit.html', 'C.H. Robinson · 재무 검토', 'CHRW 공시 원자료와 매핑'],
    ['nongshim/', '농심', 'DCF · 추정 가정 · 검토 기록'],
    ['review/', '농심 · 10년 원장', '계정별 원천 데이터와 전처리 검토'],
    ['report/', '자동 재무 보고서', '자료 입력 · 농심 · 삼양식품 · 오뚜기 예시'],
    ['', '가상 기업 DCF', '제품과 사업부별 추정 모델 테스트']
  ]
  const base = new URL('.', document.currentScript.src)
  const url = path => new URL(path, base).href
  const here = new URL(location.pathname.replace(/index\.html$/, ''), base).href
  const current = pages.findIndex(([path]) => url(path) === here)
  const catalog = document.getElementById('catalog')
  if (!catalog && current < 0) return
  const host = catalog || document.createElement('site-menu')
  const root = host.attachShadow({mode:'open'})
  const number = i => String(i+1).padStart(2,'0')
  const list = `<header><small>VALUE RECORD　/　${pages.length} REPORTS</small>
    <h1>전체 목차</h1></header>
    <nav aria-label="보고서 목록">${pages.map(([path,title,desc],i)=>`
      <a href="${url(path)}" ${i===current?'aria-current="page"':''}>
        <span>${number(i)}</span><div><b>${title}</b><small>${desc}</small></div>
        <span>${i===current?'현재':'→'}</span>
      </a>`).join('')}</nav>`
  function step(delta, label) {
    const [path,title] = pages[(current+delta+pages.length)%pages.length]
    return `<a href="${url(path)}" title="${title}" aria-label="${label} 보고서 · ${title}">${label}</a>`
  }
  root.innerHTML = `<style>
    :host{display:block;color:#163931;font:14px/1.45 Arial,sans-serif;letter-spacing:normal;text-align:left}
    :host(site-menu){position:sticky;top:0;z-index:100;background:#123831;color:white}
    *{box-sizing:border-box}
    a,button{color:inherit;font:inherit;text-decoration:none;cursor:pointer}
    button{border:none;background:none}
    .bar{display:flex;align-items:center;max-width:1180px;margin:auto;padding:0 5px}
    .bar a,.bar button{padding:11px 10px;white-space:nowrap;font-weight:bold}
    .bar button{color:#bcf3d5}
    .bar b{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 8px;font-size:13px}
    .bar a:hover,.bar button:hover{background:#28564c}
    .sheet,dialog{width:min(680px,96vw);margin:4vh auto;padding:16px 22px;background:white;color:#163931;border:1px solid #c4d2cc}
    dialog{margin:auto;max-height:92dvh;overflow:auto;overscroll-behavior:contain}
    dialog::backdrop{background:#08272088}
    header{border-bottom:2px solid;padding:4px 0 12px}
    h1{margin:4px 0 0;font-size:24px}
    small{display:block;color:#50685f;font-size:12px}
    nav a{display:grid;grid-template-columns:30px 1fr 34px;align-items:center;padding:11px 4px;border-bottom:1px solid #dae2df}
    nav a:hover,nav a:focus-visible,[aria-current]{background:#e4f4eb}
    span{color:#177058;font:bold 13px Arial,sans-serif}
    span:last-child{text-align:right}
    form{float:right}form button{padding:8px}
    footer{margin-top:12px;text-decoration:underline}
    @media(max-width:500px){.sheet,dialog{padding:12px}.bar a,.bar button{padding-inline:7px}}
    @media print{:host(site-menu){display:none}}
  </style>` + (catalog ? `<div class="sheet">${list}</div>` : `
    <div class="bar"><button aria-haspopup="dialog">☰ 전체 목차</button>
    <a href="${url('contents/')}#${pages[current][0].split('/')[0].replace(/^review$/,'nongshim')}">비교</a><b>${number(current)}　${pages[current][1]}</b>${step(-1,'이전')}${step(1,'다음')}</div>
    <dialog aria-label="전체 목차"><form method="dialog"><button>닫기 ×</button></form>
    ${list}<footer><a href="${url('contents/')}">기업 비교와 전체 목차 ↗</a></footer></dialog>`)
  if (!catalog) {
    document.body.prepend(host)
    document.documentElement.style.scrollPaddingTop = '46px'
    const dialog = root.querySelector('dialog')
    root.querySelector('.bar button').onclick = () => dialog.showModal()
    dialog.onclick = e => { if (e.target === dialog) dialog.close() }
  }
})()
