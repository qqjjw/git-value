# @intent SEC 회사별 XBRL에서 같은 결산기간의 최신 10-K/Q 수치를 선택한다. 9개월 누적값과 연간값은 별도 범위에 두고 환산은 공통 엔진이 담당한다.
import json,sys
from pathlib import Path
d=json.load(open(sys.argv[1]))
assert d['cik']==1043277
mapping=dict(sales='RevenueFromContractWithCustomerExcludingAssessedTax',ebit='OperatingIncomeLoss',pretax='IncomeLossFromContinuingOperationsBeforeIncomeTaxesExtraordinaryItemsNoncontrollingInterest',tax='IncomeTaxExpenseBenefit',profit='NetIncomeLoss',assets='Assets',liab='Liabilities',eq='StockholdersEquity',cash='CashAndCashEquivalentsAtCarryingValue',debt='LongTermDebt',cfo='NetCashProvidedByUsedInOperatingActivities',cfi='NetCashProvidedByUsedInInvestingActivities',cff='NetCashProvidedByUsedInFinancingActivities',ppe='PaymentsToAcquirePropertyPlantAndEquipment',software='PaymentsForSoftware',eps='EarningsPerShareDiluted')
extra=dict(debt='차입금 (유동분 포함)',cfi='투자현금흐름',cff='재무현금흐름',ppe='유형자산 취득',software='소프트웨어 지출',eps='희석 EPS')
rows=[]
for y in range(2021,2027):
 for month,scope,form in [('12-31','연간','10-K'),('09-30','1~9월','10-Q')]:
  if (form=='10-K' and y>2025) or (form=='10-Q' and y<2025):continue
  for k,tag in mapping.items():
   unit='USD/shares' if k=='eps' else 'USD'
   period=f'{y}-{month}'
   entries=d['facts']['us-gaap'][tag]['units'][unit]
   a=max((r for r in entries if r['form']==form and r['end']==period and ('start' not in r or r['start']==f'{y}-01-01') and r['filed']<='2026-12-24'),key=lambda r:r['filed'])
   link='https://www.sec.gov/Archives/edgar/data/1043277/'+a['accn'].replace('-','')+'/'+a['accn']+'-index.html'
   rows.append(dict(scope=scope,year=y,label=tag,value=a['val'],unit=unit,source=link,locator=f"{form} · {period} · {a['filed']} 공시 · {tag}"))
base=Path(__file__).parent/'input'
config=dict(currency='USD',aliases={v:k for k,v in mapping.items()},metrics={k:dict(name=v,unit='USD/shares' if k=='eps' else '백만 USD') for k,v in extra.items()},required=list(mapping),invert=[])
for f,x in [('CHRW.json',rows),('CHRW.json.rules.json',config)]:
 (base/f).write_text(json.dumps(x,ensure_ascii=False,indent=1))
