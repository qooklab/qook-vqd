import { readPins } from "./pin-settings";
import { db } from "./db";
import { composeWatchlist, readMarketJob } from "./market-screen";
import { decodeResearch, type ResearchSnapshot } from "./research-model";
import { marketDataRows } from "./market-data-model";

/** Read persisted data only: opening the explorer never starts KIS or DART collection. */
export async function readMarketData(code?:string) {
  const job=await readMarketJob();
  if(!job)return {run:null,rows:[]};
  const client=db();
  if(!client)throw Error("데이터 연결 설정을 확인해 주세요.");
  const stored:Record<string,any>[]=[], research=new Map<string,ResearchSnapshot>();
  // Bound each query below Supabase's default 1,000-row response limit.
  const listings=code?job.listings.filter(s=>s.code===code):job.listings;
  // The chunks are independent reads, so they run together instead of one round trip after another.
  const chunks:string[][]=[];
  for(let offset=0;offset<listings.length;offset+=200)chunks.push(listings.slice(offset,offset+200).map(s=>s.code));
  const [pages,pinned]=await Promise.all([
    Promise.all(chunks.map(codes=>Promise.all([
      client.from("stock_latest").select("*").in("code",codes),
      client.from("dart_financial_cache").select("code,note").in("code",codes),
    ]))),
    readPins(),
  ]);
  for(const [prices,snapshots] of pages){
    if(prices.error||snapshots.error)throw Error("저장된 평가 데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.");
    stored.push(...prices.data||[]);
    for(const row of snapshots.data||[]){const snapshot=decodeResearch(row.note);if(snapshot)research.set(row.code,snapshot);}
  }
  const tracked = composeWatchlist(job,pinned.pins);
  const rows=marketDataRows(job,stored,research,tracked.reasons).filter(row=>!code||row.code===code).map(({evidence,...row})=>({...row,evidence:code?evidence:undefined}));
  return {run:{runId:job.runId,status:job.status,sourceAt:job.sourceAt,completedAt:job.completedAt},rows};
}
export type MarketData = Awaited<ReturnType<typeof readMarketData>>;
