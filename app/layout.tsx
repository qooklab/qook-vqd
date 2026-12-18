import "./style.css";
import "./prices.css";
import "./pipeline.css";
import type { ReactNode } from "react";
import SiteExperience from "./site-experience";
import PwaRegister from "./pwa-register";
export const metadata = {
  title: "Qook VQD | 가치에 집중하는 투자 리서치",
  description:
    "가격·기업의 질·주주환원으로 살펴보는 국내 우량 배당주 리서치 대시보드",
  applicationName: "Qook VQD",
  appleWebApp: { capable: true, title: "Qook VQD", statusBarStyle: "default" as const },
};
export const viewport = { themeColor: "#f4f3ef" };
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ko">
      <head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..700&family=Space+Grotesk:wght@400..700&family=Space+Mono&display=swap"/><link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"/></head>
      <body>
        <a className="skip-link" href="#main-content">
          본문으로 건너뛰기
        </a>
        <SiteExperience>{children}</SiteExperience>
        <PwaRegister />
      </body>
    </html>
  );
}

