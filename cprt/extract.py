# @intent 각 회사 최근 5개 결산의 영업현금과 투자지출을 동일 기간 매출에 대응한다. 코파트 7월 결산과 10월 누적 3개월을 구분한다.
import json,sys
from pathlib import Path
root=Path(__file__).parent
for code in ['WM','RSG','CPRT']:
 doc=json.load(open(Path(sys.argv[1])/code))
 d=doc['facts']['us-gaap']
 sales={'WM':'RevenueFromContractWithCustomerExcludingAssessedTax','RSG':'Revenues','CPRT':'RevenueFromContractWithCustomerIncludingAssessedTax'}[code]
 cap='PaymentsToAcquireProductiveAssets' if code=='WM' else 'PaymentsToAcquirePropertyPlantAndEquipment'
 tags={sales:'sales',cap:'capex','NetCashProvidedByUsedInOperatingActivities':'cfo','OperatingIncomeLoss':'ebit','NetIncomeLoss':'profit','PaymentsToAcquireBusinessesNetOfCashAcquired':'buy'}
 rows=[]
 periods=[(str(y)+'-01-01',str(y)+'-12-31') for y in range(2021,2026)] if code!='CPRT' else [(str(y-1)+'-08-01',str(y)+'-07-31') for y in range(2022,2027)]+[(str(y)+'-08-01',str(y)+'-10-31') for y in [2025,2026]]
 for start,end in periods:
  for tag in tags:
   r=max((a for a in d[tag]['units']['USD'] if a.get('start')==start and a['end']==end and a['form'] in ['10-Q','10-K'] and a['filed']<='2026-12-24'),key=lambda a:a['filed'])
   acc=r['accn']
   src=f"https://www.sec.gov/Archives/edgar/data/{doc['cik']}/{acc.replace('-','')}/{acc}-index.html"
   rows.append(dict(year=int(end[:4]),scope='8~10월' if end.endswith('10-31') else '연간',label=tag,locator=start+' ~ '+end+' / '+tag,unit='USD',source=src,value=r['val']))
 rules=dict(currency='USD',aliases=tags,required=list(tags.values()),metrics={k:dict(name=l,unit='백만 USD') for k,l in [('capex','투자 지출'),('buy','기업 인수 순지출')]})
 for suffix,data in [('',rows),('.rules.json',rules)]:
  (root/'input'/(code+'.json'+suffix)).write_text(json.dumps(data,indent=1,ensure_ascii=False))
