"use client";
import Link from "next/link";
import {Fragment,useEffect,useMemo,useState} from "react";
import {csvCell,stageLabels} from "@/lib/market-data-model";
import type {MarketData} from "@/lib/market-data";
import {criteria} from "@/lib/stocks";
const number=(v:number|null,digits=0)=>v===null?"—":v.toLocaleString("ko-KR",{maximumFractionDigits:digits});
const date=(v:string|null)=>v?new Date(v).toLocaleString("ko-KR",{timeZone:"Asia/Seoul"}):"미수집";
type SortKey="name"|"cap"|"roe"|"per"|"pbr"|"rank"|"assessed"|"possible";
export default function MarketExplorer(){
  const [data,setData]=useState<MarketData|null>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true),[revision,setRevision]=useState(0);
  const [query,setQuery]=useState(""),[market,setMarket]=useState("all"),[stage,setStage]=useState("all"),[research,setResearch]=useState("all"),[asset,setAsset]=useState("ST");
  const [sort,setSort]=useState<SortKey>("rank"),[direction,setDirection]=useState(1),[page,setPage]=useState(1),[expanded,setExpanded]=useState<string|null>(null);
  const [evidence,setEvidence]=useState<Record<string,string[]>>({}),[evidenceError,setEvidenceError]=useState("");
  useEffect(()=>{setEvidence({});},[data]);
  useEffect(()=>{
    if(!expanded)return;const controller=new AbortController();setEvidenceError("");
    fetch("/api/market?code="+encodeURIComponent(expanded),{cache:"no-store",signal:controller.signal}).then(async response=>{const json=await response.json();if(!response.ok||!json.rows?.[0]?.evidence)throw Error("평가 근거 조회 실패. 상세 화면에서 다시 확인해 주세요.");setEvidence(value=>({...value,[expanded]:json.rows[0].evidence}));}).catch(e=>{if(e.name!=="AbortError")setEvidenceError(e.message);});
    return()=>controller.abort();
  },[expanded,revision]);
  useEffect(()=>{const controller=new AbortController();setLoading(true);setError("");fetch("/api/market",{cache:"no-store",signal:controller.signal}).then(async r=>{const json=await r.json();if(!r.ok)throw Error(json.error||"데이터 조회 실패");setData(json);}).catch(e=>{if(e.name!=="AbortError")setError(e.message||"데이터 조회 실패");}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});return()=>controller.abort();},[revision]);
  const rows=useMemo(()=>{
    const q=query.trim().toLocaleLowerCase();
    return (data?.rows||[]).filter(r=>(asset==="all"||r.group===asset)&&(market==="all"||r.market===market)&&(stage==="all"||r.stage===stage)&&(research==="all"||r.researchState===research)&&(!q||r.name.toLocaleLowerCase().includes(q)||r.code.toLowerCase().includes(q)))
      .sort((a,b)=>{const x=a[sort],y=b[sort];if(x===null&&y===null)return a.code.localeCompare(b.code);if(x===null)return 1;if(y===null)return -1;return (typeof x==="string"?x.localeCompare(String(y),"ko"):Number(x)-Number(y))*direction||a.code.localeCompare(b.code);});
  },[data,query,asset,market,stage,research,sort,direction]);
  const pages=Math.max(1,Math.ceil(rows.length/50)),current=Math.min(page,pages),visible=rows.slice((current-1)*50,current*50);
  const totals=useMemo(()=>{const all=(data?.rows||[]).filter(r=>r.group==="ST");return {all:all.length,pass:all.filter(r=>r.stage==="selected"||r.stage==="passed").length,excluded:all.filter(r=>r.stage==="excluded").length,complete:all.filter(r=>r.researchState==="complete").length};},[data]);
  function filter(set:(v:string)=>void,value:string){set(value);setPage(1);setExpanded(null);}
  function order(key:SortKey){setDirection(sort===key?-direction:key==="rank"||key==="name"?1:-1);setSort(key);setPage(1);}
  function download(){
    const headers=["종목코드","종목명","시장","증권구분","선별상태","사유","잠정결과","조건통과순위","시가총액(억원)","ROE(%)","수집가(원)","PER","PBR","1차점수(20점)","확인점수","평가가능배점(100점)",...criteria.map(c=>c[0]+" 점수"),"시세수집시각","시세출처","DART확인시각","DART갱신필요","마스터수집시각"];
    const csv=[headers,...rows.map(r=>[r.code,r.name,r.market,r.group,stageLabels[r.stage],r.reason,r.provisional?"잠정":"확정",r.rank,r.cap,r.roe,r.price,r.per,r.pbr,r.screenScore,r.assessed,r.possible,...r.values,r.quoteAt,r.quoteSource==="current"?"현재 선별 회차":r.quoteSource==="previous"?"별도 저장 시세":"미수집",r.researchAt,r.researchStale?"예":"아니오",data?.run?.sourceAt])].map(row=>row.map(csvCell).join(",")).join("\r\n");
    const url=URL.createObjectURL(new Blob(["\uFEFF",csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="qook-market-"+new Date().toISOString().slice(0,10)+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  const heading=(key:SortKey,label:string)=><th scope="col" aria-sort={sort===key?(direction===1?"ascending":"descending"):"none"}><button onClick={()=>order(key)}>{label} {sort===key?(direction===1?"↑":"↓"):"↕"}</button></th>;
  return <section className="market-explorer" aria-label="전체 종목 조회">
    <div className="explorer-intro"><p>1차 선별은 <strong>PER·PBR 20점</strong>, 상세 평가는 <strong>10개 항목 100점</strong> 기준입니다. 미평가는 0점이 아니며, 평가 범위가 다른 점수의 단순 비교에 주의하세요. 이 화면은 저장된 데이터만 읽습니다.</p><div><Link href="/screen">선별 기준·수집 진행률 ↗</Link><button onClick={()=>setRevision(v=>v+1)} disabled={loading}>{loading?"불러오는 중…":"저장 데이터 새로고침"}</button></div></div>
    {error&&<div className="notice" role="alert"><strong>조회 확인 필요</strong><span>{error}</span><button onClick={()=>setRevision(v=>v+1)}>다시 시도</button></div>}
    {data&&<>
      <div className="explorer-metrics"><div><span>전체 주권(ST)</span><strong>{number(totals.all)}</strong></div><div><span>1차 조건 통과</span><strong>{number(totals.pass)}</strong></div><div><span>조건 제외</span><strong>{number(totals.excluded)}</strong></div><div><span>100점 전체 평가 완료</span><strong>{number(totals.complete)}</strong></div></div>
      {data.run&&<p className="explorer-stamp">마스터 수집 {date(data.run.sourceAt)} · {data.run.status==="complete"?"1차 선별 완료":"수집 미완료 · 후보 순위는 잠정 결과"} · 주가·공시는 종목별 확인 시각 기준</p>}
      <div className="explorer-filters"><label className="explorer-search">종목 찾기<input type="search" value={query} placeholder="종목명 또는 6자리 코드" onChange={e=>filter(setQuery,e.target.value)}/></label><label>시장<select value={market} onChange={e=>filter(setMarket,e.target.value)}><option value="all">전체 시장</option><option>KOSPI</option><option>KOSDAQ</option></select></label><label>선별 상태<select value={stage} onChange={e=>filter(setStage,e.target.value)}><option value="all">전체 상태</option>{Object.entries(stageLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>상세평가<select value={research} onChange={e=>filter(setResearch,e.target.value)}><option value="all">전체 평가</option><option value="complete">전체 평가 완료</option><option value="partial">일부 평가</option><option value="none">미평가</option></select></label><label>증권 구분<select value={asset} onChange={e=>filter(setAsset,e.target.value)}><option value="ST">주권(ST)</option><option value="all">마스터 전체</option></select></label></div>
      <div className="explorer-results"><p role="status">검색 결과 <strong>{number(rows.length)}</strong>개 · 종목을 누르면 평가 항목과 개별 조회를 볼 수 있어요.</p><button onClick={download} disabled={!rows.length||loading}>검색 결과 CSV ↓</button></div>
      {!data.run?<div className="empty-state">저장된 선별 결과가 없습니다. <Link href="/screen">전 종목 선별을 먼저 실행하세요 ↗</Link></div>:<>
      <div className="screen-table-wrap explorer-table-wrap" tabIndex={0} role="region" aria-label="전체 종목 결과 표, 가로 스크롤 가능"><table className="screen-table explorer-table"><caption className="sr-only">전체 종목 선별 결과 및 저장 평가 내역. 일부 점수는 미평가 항목을 포함합니다.</caption><thead><tr>{heading("name","종목")}<th scope="col">시장</th><th scope="col">선별 상태·사유</th>{heading("rank","통과 순위")}{heading("cap","시총(억)")}{heading("roe","ROE %")}<th scope="col">수집가(원)</th>{heading("per","PER")}{heading("pbr","PBR")}<th scope="col">1차 /20</th>{heading("assessed","확인 점수")}{heading("possible","평가 배점 /100")}</tr></thead><tbody>{visible.map(r=><Fragment key={r.code}><tr className={expanded===r.code?"is-expanded":""}><th scope="row"><button className="explorer-stock" onClick={()=>setExpanded(expanded===r.code?null:r.code)} aria-expanded={expanded===r.code} aria-controls={expanded===r.code?"evidence-"+r.code:undefined}>{r.name} <span>{expanded===r.code?"−":"+"}</span><small>{r.code}</small></button>{r.group==="ST"&&<Link className="explorer-detail-link" href={`/stocks/${r.code}`}>주가·DART 조회 ↗</Link>}</th><td>{r.market}</td><td className="explorer-reason"><span className={"explorer-stage stage-"+r.stage}>{r.provisional&&(r.stage==="selected"||r.stage==="passed")?"잠정 · ":""}{stageLabels[r.stage]}</span><small>{r.reason}</small></td><td>{number(r.rank)}</td><td>{number(r.cap)}</td><td>{number(r.roe,2)}</td><td>{number(r.price)}{r.quoteSource==="previous"&&<small>별도 저장 시세</small>}</td><td>{number(r.per,2)}</td><td>{number(r.pbr,2)}</td><td>{number(r.screenScore)}</td><td>{r.assessed===null?"미평가":number(r.assessed)}<small>{r.researchState==="complete"?"전체 평가":r.researchState==="partial"?"일부 평가":""}</small></td><td>{r.possible}/100</td></tr>{expanded===r.code&&<tr><td colSpan={12} className="explorer-evidence"><div id={"evidence-"+r.code}><div className="explorer-evidence-heading"><div><h2>{r.name} · 평가 내역</h2><p>시세 {date(r.quoteAt)} · DART {date(r.researchAt)}{r.researchStale?" · 공시 갱신 필요":""}{r.researchIssues?" · 일부 공시 미확인":""}</p><p>마스터 기준일 {r.referenceDate||"미확인"} · ROE·시가총액은 마스터 제공값입니다.</p></div>{r.group==="ST"&&<Link className="hero-cta" href={`/stocks/${r.code}`}>주가·DART 개별 조회 ↗</Link>}</div><div className="explorer-score-grid">{criteria.map(([label,max],i)=><details key={label}><summary>{label}<strong>{r.values[i]===null?"미평가":`${r.values[i]} / ${max}`}</strong></summary><p>{evidence[r.code]?.[i]||evidenceError||"평가 근거 불러오는 중…"}</p></details>)}</div><p>선별되지 않은 주권도 상세 화면에서 개별 조회할 수 있습니다. 개별 조회는 자동 선정 30개 목록을 바꾸지 않습니다.</p></div></td></tr>}</Fragment>)}</tbody></table></div>
      {!rows.length&&<p className="empty-state">조건에 맞는 종목이 없습니다. 검색어나 필터를 바꿔보세요.</p>}
      <div className="explorer-pagination"><button disabled={current<=1} onClick={()=>{setPage(current-1);setExpanded(null);}}>← 이전</button><span>{current} / {pages} 페이지 · 50개씩</span><button disabled={current>=pages} onClick={()=>{setPage(current+1);setExpanded(null);}}>다음 →</button></div></>}
    </>}
    {loading&&!data&&<div role="status" className="explorer-loading"><p>전체 종목과 저장된 평가 내역을 불러오고 있습니다.</p><div aria-hidden="true">{Array.from({length:8},(_,i)=><i key={i}/>)}</div></div>}
  </section>;
}
