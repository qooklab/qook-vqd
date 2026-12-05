import Link from "next/link";
import ResearchDesk from "../research-desk";
import { WatchDetails } from "../pipeline";
import StockTable, { type StockRow } from "../stock-table";
import { Header, Footer } from "../site-chrome";
import ResearchProgress from "../research-progress";
import { watchRows } from "@/lib/watch-rows";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const metadata = { title: "관찰 종목 | Qook VQD", description: "추적 중인 종목의 시세, 모형 매수기준과 100점 평가 현황" };
export default async function Watchlist() {
  const { universe, rows, researchError, connected, failed, available, remaining } = await watchRows();
  const assessed = rows.filter((r) => r.complete).length;
  return (
    <div className="site-shell">
      <Header />
      <main id="main-content" className="dashboard">
        <section className="pipeline pipeline-head" aria-labelledby="pipeline-title">
          <header>
            <div>
              <h1 id="pipeline-title">관찰 종목</h1>
              <p>
                추적 {rows.length}종목 · 고정 {universe.pins.length}개 · 상세 평가 완료 {available ? assessed : "—"}종목
              </p>
            </div>
            <Link href="/manage">데이터 관리 ↗</Link>
          </header>
        </section>
        {remaining > 0 && <ResearchProgress remaining={remaining} />}
        {researchError && <div className="notice" role="status"><strong>평가 근거 확인 필요</strong><span>{researchError}</span></div>}
        {!connected && (
          <div className="notice" role="status">
            <strong>데이터 연결 대기</strong>
            <span>현재 등록 종목만 표시합니다. 데이터 연결 후 시세와 평가가 표시됩니다.</span>
          </div>
        )}
        {failed && (
          <div className="notice" role="status">
            <strong>데이터를 불러오지 못했습니다</strong>
            <span>잠시 후 다시 확인해 주세요. 현재 등록 종목만 표시합니다.</span>
          </div>
        )}
        <section className="holdings" aria-labelledby="universe-title">
          <div className="section-heading">
            <div>
              <h2 id="universe-title">
                종목 목록 <span className="count-badge">{rows.length}</span>
              </h2>
            </div>
            <Link className="text-link" href="/methodology">
              점수 읽는 방법 →
            </Link>
          </div>
          <StockTable rows={rows as StockRow[]} />
        </section>
        <ResearchDesk rows={rows.map(r=>({name:r.name,code:r.code,price:r.price??null,entry:r.buy_price??null,vals:r.vals,possible:r.possible,score:r.assessed,stamp:r.updated_at??null,dividend:r.dividend_yield??null,pinned:universe.pins.some(([,pinCode])=>pinCode===r.code)}))} available={available}/>
        <WatchDetails universe={universe} rows={rows} available={available} />
        <Footer />
      </main>
    </div>
  );
}
