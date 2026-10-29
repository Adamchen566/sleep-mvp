from pathlib import Path
import json, requests
from bs4 import BeautifulSoup

ROOT=Path(__file__).resolve().parents[1]
SOURCES=[
 ('cern-web','CERN','The birth of the Web','https://home.cern/science/computing/the-birth-of-the-web'),
 ('cern-license','CERN','Licensing the Web','https://home.web.cern.ch/fr/science/computing/birth-web/licensing-web/'),
 ('nist-gps','NIST','How Do You Measure Your Location Using GPS?','https://www.nist.gov/how-do-you-measure-it/how-do-you-measure-your-location-using-gps'),
 ('faa-gps','FAA','GPS — How It Works','https://www.faa.gov/about/office_org/headquarters_offices/ato/service_units/techops/navservices/gnss/gps/howitworks'),
 ('ecb-inflation','ECB','What is inflation?','https://www.ecb.europa.eu/ecb-and-you/explainers/tell-me-more/html/what_is_inflation.en.html'),
 ('rba-inflation','RBA','Inflation and its Measurement','https://www.rba.gov.au/education/resources/explainers/inflation-and-its-measurement.html'),
 ('rba-money','RBA','What is Money?','https://www.rba.gov.au/education/resources/explainers/what-is-money.html'),
 ('imf-money','IMF','Money: At the Center of Transactions','https://www.imf.org/en/publications/fandd/issues/series/back-to-basics/money'),
 ('gs1-timeline','GS1','GS1 Historical Timeline','https://support.gs1.org/support/solutions/articles/43000734073-gs1-historical-timeline'),
 ('ibm-upc','IBM','The UPC','https://www.ibm.com/history/upc'),
 ('si-container','Smithsonian NMAH','Transforming the Waterfront','https://americanhistory.si.edu/explore/exhibitions/america-on-the-move/online/transforming-waterfront'),
 ('rmg-harrison','Royal Museums Greenwich','Longitude found — the story of Harrison’s timekeepers','https://www.rmg.co.uk/stories/time/harrisons-clocks-longitude-problem'),
 ('rmg-h4','Royal Museums Greenwich','H4 — collection record','https://www.rmg.co.uk/collections/objects/rmgc-object-79142'),
 ('idp-sutra','British Library / IDP','Buddhist texts: The Diamond Sutra','https://idp.bl.uk/discover/learning/buddhism-on-the-silk-roads/articles/buddhism-on-the-ground/buddhist-texts-the-diamond-sutra/'),
 ('idp-object','British Library / IDP','Or.8210/P.2 — object record','https://idp.bl.uk/collection/51FDAEAFB4A24E2E9981692A98130BC8/'),
 ('noaa-tides','NOAA','What Causes Tides?','https://oceanservice.noaa.gov/education/tutorial_tides/tides02_cause.html'),
 ('noaa-cycles','NOAA','Types and Causes of Tidal Cycles','https://oceanservice.noaa.gov/education/tutorial_tides/tides07_cycles.html'),
 ('noaa-spring','NOAA','Tidal Variations','https://oceanservice.noaa.gov/education/tutorial_tides/tides06_variations.html'),
 ('nasa-seasons','NASA','What Causes the Seasons?','https://spaceplace.nasa.gov/seasons/en/'),
 ('noaa-seasons','NOAA / NWS','The Seasons, the Equinox, and the Solstices','https://www.weather.gov/cle/Seasons'),
 ('openai-output','OpenAI','Terms of Use — output ownership and accuracy','https://openai.com/policies/terms-of-use/'),
]

def main():
    out=ROOT/'evidence/research';out.mkdir(parents=True,exist_ok=True)
    rows=[]
    for sid,author,title,url in SOURCES:
        row=dict(source_id=sid,publisher=author,title=title,url=url,retrieved_date='2026-10-28',role='fact_reference_only_not_asset_license',evidence_path='',status='unavailable')
        try:
            r=requests.get(url,timeout=45);r.raise_for_status()
            (out/f'{sid}.html').write_bytes(r.content)
            soup=BeautifulSoup(r.content,'html.parser')
            for t in soup(['script','style','nav','footer','header']): t.decompose()
            body=soup.find('main') or soup.find('article') or soup
            text=body.get_text('\n',strip=True)
            (out/f'{sid}.txt').write_text('URL: '+url+'\nRetrieved: 2026-10-28 Australia/Sydney\n\n'+text,encoding='utf-8')
            row.update(status='retrieved_not_human_factchecked',evidence_path=f'evidence/research/{sid}.txt',html_path=f'evidence/research/{sid}.html',text_chars=len(text))
        except Exception as e: row['error']=str(e)
        rows.append(row)
        (out/'index.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf-8')
        print(sid,row['status'],flush=True)

if __name__=='__main__':main()
