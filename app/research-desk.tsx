"use client";
import {useEffect,useState} from "react";
import {criteria} from "@/lib/stocks";
import {priceGap} from "@/lib/price-gap";
type Row={name:string;code:string;price:number|null;entry:number|null;vals:(number|null)[];possible:number;score:number;stamp:string|null;dividend:number|null;pinned:boolean};
export default function ResearchDesk({rows,available}:{rows:Row[];available:boolean}){
  const [codes,choose]=useState<string[]>([]);
  const [changes,setChanges]=useState<string[]>([]);
  useEffect(()=>{
    if(!available)return;
    const pins=rows.filter(r=>r.pinned && r.stamp);
    try{
      const previous:Row[]=JSON.parse(localStorage.getItem("vqd-pin-visit-v1")||"[]");
      const notes:string[]=[],fresh:string[]=[];
      for(const r of pins){
        const old=previous.find(p=>p.code===r.code);
        if(!old){fresh.push(r.name);continue;}
        r.vals.forEach((v,i)=>{if(v!==old.vals[i])notes.push(r.name+" · "+criteria[i][0]+" "+(old.vals[i]??"미평가")+" → "+(v??"미평가"));});
        if(r.entry && r.price && old.entry && old.price && (r.price<=r.entry)!==(old.price<=old.entry))notes.push(r.name+" · "+priceGap(r.price,r.entry));
      }
      if(fresh.length)notes.push("다음 방문부터 변화를 비교합니다: "+fresh.join(", "));
      setChanges(notes);
      if(pins.length)localStorage.setItem("vqd-pin-visit-v1",JSON.stringify(pins));
    }catch{}
  },[rows,available]);
  const selected=(codes.length?codes:["",""]).map(c=>rows.find(r=>r.code===c));
  return <section className="pipeline"><h2>고정 종목 · 지난 방문 이후</h2><p>{available?(changes.join(" / ")||"이 브라우저에서 확인된 평가·매수가 구간 변화가 없습니다."):"자료 조회 대기"}</p>
    <details><summary>종목 비교 · 최대 3개</summary><div className="coverage-grid">{[0,1,2].map(i=><div key={i}><label>종목 {i+1} <select value={codes[i]||""} onChange={e=>{const next=[...codes];next[i]=e.target.value;choose(next);}}><option value="">선택</option>{rows.map(r=><option key={r.code} value={r.code} disabled={codes.includes(r.code)&&codes[i]!==r.code}>{r.name}</option>)}</select></label>
    {selected[i] && <section><p>현재가 {selected[i]?.price?.toLocaleString()??"—"}원 · 기준 {selected[i]?.entry?.toLocaleString()??"—"}원</p><p>{priceGap(selected[i]!.price,selected[i]!.entry)}</p><p>확인 {selected[i]!.score}점 / 평가 가능 {selected[i]!.possible}점 · 배당률 {selected[i]!.dividend??"—"}%</p><small>최근 수집 {selected[i]?.stamp?.slice(0,10)??"미확인"}</small></section>}</div>)}</div></details></section>;
}