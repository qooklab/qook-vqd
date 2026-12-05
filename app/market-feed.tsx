import {findCorp} from "@/lib/dart";
type Item={title:string;url:string;date:string};
async function json(url:URL,headers?:Record<string,string>){
  const res=await fetch(url,{headers,next:{revalidate:1800},signal:AbortSignal.timeout(6500)});
  if(!res.ok)throw Error("조회 지연");
  return res.json();
}
async function filings(code:string):Promise<Item[]>{
  const corp=await findCorp(code);
  if(!corp||!process.env.DART_API_KEY)throw Error();
  const url=new URL("https://opendart.fss.or.kr/api/list.json");
  url.search=new URLSearchParams({corp_code:corp,crtfc_key:process.env.DART_API_KEY,page_count:"30",bgn_de:new Date(Date.now()-85*86400000).toISOString().slice(0,10).replaceAll("-","")}).toString();
  const data=await json(url);
  if(data.status==="013")return [];
  if(data.status!=="000")throw Error();
  return data.list.filter((r:{rcept_no:string})=>/^\d{14}$/.test(r.rcept_no)).slice(0,8).map((r:{rcept_no:string;report_nm:string;rcept_dt:string})=>({title:r.report_nm,date:/^d{8}$/.test(r.rcept_dt)?r.rcept_dt.slice(0,4)+"."+r.rcept_dt.slice(4,6)+"."+r.rcept_dt.slice(6):r.rcept_dt,url:"https://dart.fss.or.kr/dsaf001/main.do?rcpNo="+r.rcept_no}));
}
async function news(name:string):Promise<Item[]>{
  const id=process.env.NAVER_CLIENT_ID,secret=process.env.NAVER_CLIENT_SECRET;
  if(!id||!secret)throw Error();
  const url=new URL("https://openapi.naver.com/v1/search/news.json");
  url.search=new URLSearchParams({query:name,sort:"date",display:"15"}).toString();
  const data=await json(url,{"X-Naver-Client-Id":id,"X-Naver-Client-Secret":secret});
  const seen=new Set<string>(),items:Item[]=[];
  for(const r of data.items){const title=String(r.title).replace(/<[^>]*>/g,"").replace(/&quot;/g,'"').replace(/&amp;/g,"&");const url=r.originallink||r.link;
    if(!/^https?:\/\//.test(url)||seen.has(title)||seen.has(url))continue;
    seen.add(title);seen.add(url);items.push({title,url,date:new Date(r.pubDate).toLocaleDateString("ko-KR",{timeZone:"Asia/Seoul"})});}
  return items.slice(0,5);
}
export async function CompanyFeed({code,name}:{code:string;name:string}){
  const issuer=({"005935":"삼성전자","000815":"삼성화재"} as Record<string,string>)[code]||name;
  const [reports,articles]=await Promise.allSettled([filings(code),news(issuer)]);
  const ratio=({"086790":"보통주자본비율(CET1)","316140":"보통주자본비율(CET1)","000815":"지급여력비율(K-ICS)"} as Record<string,string>)[code];
  const capital:Record<string,[string,string]>={"086790":["13.45% 예상","https://file.alphasquare.co.kr/media/pdfs/company-ir/20261023하나금융지주_2026년도_3분기_경영실적.pdf"],"316140":["13.83% 잠정","https://dart.fss.or.kr/dsaf001/main.do?rcpNo=20261120000549"],"000815":["280.8%","https://www.kfenews.co.kr/news/articleView.html?idxno=667977"]};
  return <section className="pipeline"><h2>{issuer} 공시·뉴스</h2>{issuer!==name&&<p>기업 공시는 {issuer}, 시세와 배당은 {name} 기준입니다.</p>}{ratio&&<p>건전성 확인 지표 · {ratio} {capital[code][0]} · 2026년 3분기 참고값 · <a href={capital[code][1]} target="_blank" rel="noreferrer">출처 ↗</a></p>}
    {[reports,articles].map((result,i)=><section key={i}><h3>{i?"관련 뉴스":"최근 공시"}</h3>{result.status==="fulfilled"?result.value.length?<ul>{result.value.map(item=><li key={item.url}><small>{item.date} </small><a href={item.url} target="_blank" rel="noreferrer">{item.title} ↗</a></li>)}</ul>:<p>조회된 항목이 없습니다.</p>:<p>{i?<a href={"https://search.naver.com/search.naver?where=news&query="+encodeURIComponent(issuer)} target="_blank" rel="noreferrer">네이버에서 관련 뉴스 보기 ↗</a>:"공시 조회 지연"}</p>}</section>)}</section>;
}
export async function MarketRates(){
  try{
    const data=await json(new URL("https://api.frankfurter.dev/v1/latest?base=USD&symbols=KRW,JPY"));
    if(!Number.isFinite(data.rates?.KRW)||!Number.isFinite(data.rates?.JPY))throw Error();
    return <section className="pipeline"><h2>시장 환율</h2><p>1달러 {data.rates.KRW.toLocaleString("ko-KR")}원 · 100엔 {(100*data.rates.KRW/data.rates.JPY).toLocaleString("ko-KR",{maximumFractionDigits:2})}원</p><small>Frankfurter · 기준환율 · {data.date}</small></section>;
  }catch{return <p>시장 기준환율 조회 지연</p>;}
}
export async function PinnedFilings({pins}:{pins:readonly (readonly [string,string])[]}){
  const result=await Promise.allSettled(pins.map(async ([name,code])=>(await filings(code)).filter(item=>/배당|소각|자기주식|영업.*실적|분기보고서|반기보고서|사업보고서|정정/.test(item.title)).map(item=>({...item,name}))));
  const items=result.flatMap(r=>r.status==="fulfilled"?r.value:[]).sort((a,b)=>b.date.localeCompare(a.date));
  return <details><summary>고정 종목 최근 주요 공시</summary>{items.length?<ul>{items.slice(0,10).map(item=><li key={item.name+item.url}>{item.date} · {item.name} · <a href={item.url} target="_blank" rel="noreferrer">{item.title} ↗</a></li>)}</ul>:<p>표시할 공시가 없습니다.</p>}{result.some(r=>r.status==="rejected")&&<p>일부 발행회사 조회 지연</p>}</details>;
}