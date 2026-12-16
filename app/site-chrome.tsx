"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExperienceControls } from "./site-experience";

export function Header() {
  const path = usePathname();
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link className="brand" href="/" aria-label="Qook VQD 홈">
          <span>
            qook<span className="brand-accent">VQD</span>
          </span>
        </Link>
        <nav aria-label="주 메뉴">
          <Link
            href="/"
            aria-current={path === "/" ? "page" : undefined}
          >
            소개
          </Link>
          <Link
            href="/stocks"
            aria-current={path.startsWith("/stocks") ? "page" : undefined}
          >
            관찰 종목
          </Link>
          <Link href="/screen" aria-current={path === "/screen" ? "page" : undefined}>전 종목 선별</Link>
          <Link href="/market" aria-current={path === "/market" ? "page" : undefined}>전체 종목 데이터</Link>
          <Link
            href="/methodology"
            aria-current={path === "/methodology" ? "page" : undefined}
          >
            평가 기준
          </Link>
          <Link
            href="/manage"
            aria-current={path === "/manage" ? "page" : undefined}
          >
            데이터 관리
          </Link>
        </nav>
        <ExperienceControls />
      </div>
    </header>
  );
}
export function Footer() {
  return (
    <footer className="footer">
      <div className="footer-main">
        <div>
          <span className="footer-wordmark">
            qook<i>.</i>
          </span>
          <p>가격·주주환원·재무로 보는 한국 주식 리서치.</p>
          <small>VQD: Value, Quality &amp; Dividend</small>
        </div>
        <nav aria-label="하단 메뉴">
          <span>화면</span>
          <Link href="/stocks">관찰 종목</Link>
          <Link href="/screen">전 종목 선별</Link>
          <Link href="/market">전체 종목 데이터</Link>
          <Link href="/methodology">평가 기준</Link>
          <Link href="/manage">데이터 관리</Link>
        </nav>
        <div className="footer-sources">
          <span>자료 출처</span>
          <span>한국투자증권 KIS 시세</span>
          <span>금융감독원 DART 공시</span>
          <span>금융통계정보시스템 FISIS</span>
        </div>
      </div>
      <div className="footer-base">
        <span>© Qook VQD</span>
        <span>수집 시점 기준 데이터 · 투자 판단의 책임은 투자자에게 있습니다.</span>
      </div>
    </footer>
  );
}

