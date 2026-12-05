import { Suspense } from "react";
import Link from "next/link";
import { MarketRates, PinnedFilings } from "./market-feed";
import { FlowSummary } from "./pipeline";
import { Header, Footer } from "./site-chrome";
import { watchRows } from "@/lib/watch-rows";
import { priceGap } from "@/lib/price-gap";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const won = (value: number | null | undefined) => (value == null ? "—" : value.toLocaleString("ko-KR") + "원");
/** Introduction and a short summary only; the full table lives on /stocks. */
export default async function Home() {
  const { universe, rows, available, connected } = await watchRows();
  const complete = rows.filter((r) => r.complete).length;
  const partial = rows.filter((r) => !r.complete && r.possible > 0).length;
  const below = rows.filter((r) => r.price != null && r.buy_price != null && r.price <= r.buy_price);
  const latest = rows.map((r) => r.updated_at).filter((v): v is string => typeof v === "string").sort().pop();
  const top = rows.filter((r) => r.possible > 0).slice(0, 5);
  return (
    <div className="site-shell">
      <Header />
      <main id="main-content" className="dashboard home-page">
        <section className="home-hero" aria-labelledby="home-title">
          <span className="section-overline">Value · Quality · Dividend</span>
          <h1 id="home-title">
            가격 너머의 가치를 보는
            <br />
            한국 주식 리서치<span className="title-period">.</span>
          </h1>
          <p>
            코스피·코스닥 전 종목에 같은 조건을 적용해 후보를 고르고, 가격·주주환원·재무의 10개 항목을 100점으로
            평가합니다. 확인하지 못한 항목은 0점이 아니라 미평가로 남깁니다.
          </p>
          <div className="home-actions">
            <Link className="hero-cta" href="/stocks">
              관찰 종목 {rows.length}개 보기 →
            </Link>
            <Link className="text-link" href="/methodology">
              평가 기준 읽기 →
            </Link>
          </div>
        </section>
        <section className="home-summary" aria-labelledby="summary-title">
          <div className="section-heading">
            <h2 id="summary-title">지금 요약</h2>
            <span className="section-meta">
              {latest ? "최근 시세 수집 " + new Date(latest).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" }) : connected ? "시세 수집 대기" : "데이터 연결 대기"}
            </span>
          </div>
          <div className="home-figures">
            <Link href="/stocks">
              <span>관찰 종목</span>
              <strong>{rows.length}</strong>
              <small>고정 {universe.pins.length} · 자동 선별 {rows.length - universe.pins.length}</small>
            </Link>
            <Link href="/stocks">
              <span>100점 평가 완료</span>
              <strong>{available ? complete : "—"}</strong>
              <small>{available ? `일부 평가 ${partial} · 미평가 ${rows.length - complete - partial}` : "평가 현황 조회 대기"}</small>
            </Link>
            <Link href="/stocks">
              <span>모형 매수기준 이하</span>
              <strong>{available ? below.length : "—"}</strong>
              <small>{below.length ? below.slice(0, 3).map((r) => r.name).join(", ") + (below.length > 3 ? " 외" : "") : "현재가가 기준보다 낮은 종목"}</small>
            </Link>
          </div>
          {top.length > 0 && (
            <div className="home-top">
              <h3>확인 점수 상위 {top.length}종목</h3>
              <ol>
                {top.map((r) => (
                  <li key={r.code}>
                    <Link href={`/stocks/${r.code}`}>
                      <strong>{r.name}</strong>
                      <span>
                        {r.assessed}점 <small>/ 평가 가능 {r.possible}점</small>
                      </span>
                      <span>{won(r.price)}</span>
                      <small>{priceGap(r.price ?? null, r.buy_price ?? null)}</small>
                    </Link>
                  </li>
                ))}
              </ol>
              <p>평가된 항목 수가 종목마다 달라 점수를 단순 비교할 수는 없습니다. 평가 가능 배점을 함께 보세요.</p>
            </div>
          )}
        </section>
        <FlowSummary universe={universe} rows={rows} available={available} />
        <Suspense fallback={<p>고정 종목 공시 확인 중…</p>}>
          <PinnedFilings pins={universe.pins} />
        </Suspense>
        <Suspense fallback={<p>시장 환율 조회 중…</p>}>
          <MarketRates />
        </Suspense>
        <nav className="home-links" aria-label="화면 안내">
          <Link href="/stocks"><strong>관찰 종목</strong><span>추적 중인 종목의 시세·매수기준·점수</span></Link>
          <Link href="/screen"><strong>전 종목 선별</strong><span>선별 조건과 통과·제외 내역</span></Link>
          <Link href="/market"><strong>전체 종목 데이터</strong><span>모든 상장 종목 검색과 CSV</span></Link>
          <Link href="/methodology"><strong>평가 기준</strong><span>10개 항목의 배점과 산식</span></Link>
        </nav>
        <Footer />
      </main>
    </div>
  );
}
