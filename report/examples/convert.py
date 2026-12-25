# @intent 이미 저장된 연결 손익 표의 기수와 기간을 대조해 연도 열로 옮긴다. 값과 행 순서는 보존한다.
import json,re,sys
from pathlib import Path
from lxml import html
def convert(file):
    doc=html.parse(str(file),html.HTMLParser(encoding='utf-8'))
    tables=[[[' '.join(c.text_content().split()) for c in row.xpath('./td|./th')]
             for row in table.xpath('.//tr')] for table in doc.xpath('//table')]
    info,body=tables
    title=info[0][0]
    assert title in ('연결 손익계산서','연결 포괄손익계산서') and info[-1][0]=='(단위 : 원)'
    periods={}
    for row in info[1:-1]:
        term,year=re.fullmatch(r'(제 \d+ 기) (\d{4})\.01\.01 부터 \2\.12\.31 까지',row[0]).groups()
        periods[term]=year
    years=[periods[t] for t in body[0][1:]]
    assert len(set(years))==len(years)
    result=[]
    for i,row in enumerate(body[1:],2):
        assert len(row)==len(years)+1
        result.append(dict(label=row[0],locator=f'{title} · 표 2 · 행 {i}',**dict(zip(years,row[1:]))))
    return dict(defaults=dict(unit='원',scope='연결',source=Path(str(file)+'.url').read_text().strip()),rows=result)
if __name__=='__main__':
    print(json.dumps(convert(Path(sys.argv[1])),ensure_ascii=False,indent=2))
