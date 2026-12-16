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
/** The 100-point model as an instrument: price 35, shareholder return 30, financials 35. */
function ScoreDial() {
  return (
    <div className="value-instrument" aria-hidden="true">
      <svg className="instrument-dial" viewBox="0 0 460 460" fill="none">
        <circle cx="230" cy="230" r="214" stroke="currentColor" strokeOpacity=".28" strokeWidth="8" pathLength="120" strokeDasharray=".14 .86" />
        <circle cx="230" cy="230" r="211" stroke="currentColor" strokeWidth="14" pathLength="12" strokeDasharray=".03 .97" />
        <circle cx="230" cy="230" r="196" stroke="currentColor" strokeOpacity=".16" />
        <g strokeWidth="10" strokeLinecap="butt">
          <circle className="dial-arc" cx="230" cy="230" r="170" stroke="currentColor" pathLength="100" strokeDasharray="34 66" transform="rotate(-90 230 230)" />
          <circle className="dial-arc dial-arc-accent" cx="230" cy="230" r="170" pathLength="100" strokeDasharray="29 71" transform="rotate(36 230 230)" />
          <circle className="dial-arc" cx="230" cy="230" r="170" stroke="currentColor" strokeOpacity=".32" pathLength="100" strokeDasharray="34 66" transform="rotate(144 230 230)" />
        </g>
        <text x="330" y="168" textAnchor="middle">VALUE 35</text>
        <text x="230" y="352" textAnchor="middle">DIVIDEND 30</text>
        <text x="130" y="168" textAnchor="middle">QUALITY 35</text>
        <circle cx="230" cy="230" r="92" stroke="currentColor" strokeOpacity=".16" strokeDasharray="2 6" />
        <g className="instrument-needle">
          <line x1="230" y1="230" x2="332" y2="128" stroke="currentColor" strokeWidth="2" />
          <circle cx="332" cy="128" r="4" fill="currentColor" />
        </g>
        <circle className="dial-hub" cx="230" cy="230" r="11" />
      </svg>
      <div className="instrument-caption">
        <span>100점 평가 모형</span>
        <span className="instrument-hint">가격 35 · 주주환원 30 · 재무 35</span>
      </div>
    </div>
  );
}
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
          <div className="hero-ruler" aria-hidden="true">
            {Array.from({ length: 16 }, (_, i) => (
              <span key={i} style={{ top: (i + 1) * 64 }}>{(i + 1) * 64}</span>
            ))}
          </div>
          <ScoreDial />
          <div className="hero-title">
            <span className="section-overline">Value · Quality · Dividend</span>
            <h1 id="home-title">
              가격 너머의
              <br />
              가치를 봅니다<span className="title-period">.</span>
            </h1>
          </div>
          <div className="hero-side">
            <p>
              코스피·코스닥 전 종목에 같은 조건을 적용해 후보를 고르고, 가격·주주환원·재무 10개 항목을 100점으로
              평가하는 한국 주식 리서치.
            </p>
            <div className="home-actions">
              <Link className="hero-cta" href="/stocks">
                관찰 종목 {rows.length}개 보기 <span aria-hidden="true">→</span>
              </Link>
              <Link className="hero-ghost" href="/methodology">
                평가 기준 읽기 <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
          <p className="hero-hint">
            <i aria-hidden="true" />
            <span>
              <strong>점수는 확인한 항목만 더합니다.</strong> 확인하지 못한 항목은 0점이 아니라 미평가로 남깁니다.
            </span>
          </p>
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
