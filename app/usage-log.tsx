"use client";
import { useState } from "react";

type Row = { at: string; service: string; action: string; code: string | null; detail: string | null; ip: string | null; country: string | null; agent: string | null; referer: string | null };
const labels: Record<string, string> = {
  "token-issued": "KIS 토큰 발급 (알림톡 발송)",
  "chart-fetch": "KIS 기간별 시세 조회",
  "chart-request": "차트 요청 (방문자)",
  "cron-quotes": "자동 수집: 시세",
  "manual-refresh": "수동 갱신",
  "screen-run": "전 종목 선별 실행",
};
const when = (value: string) => new Date(value).toLocaleString("ko-KR", { timeZone: "Asia/Seoul", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
/** A short name for the browser or crawler, so the table stays readable. */
function agentName(agent: string | null) {
  if (!agent) return "알 수 없음";
  const bot = agent.match(/([A-Za-z-]*(?:bot|crawler|spider|preview)[A-Za-z-]*)/i);
  if (bot) return bot[1] + " (로봇)";
  const phone = /Mobile|Android|iPhone/.test(agent) ? " · 모바일" : "";
  const name = /Edg\//.test(agent) ? "Edge" : /Chrome\//.test(agent) ? "Chrome" : /Firefox\//.test(agent) ? "Firefox" : /Safari\//.test(agent) ? "Safari" : agent.slice(0, 24);
  return name + phone;
}

export default function UsageLog({ secret }: { secret: string }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const load = async () => {
    setLoading(true); setMessage("");
    try {
      const response = await fetch("/api/usage", { headers: { authorization: "Bearer " + secret }, cache: "no-store" });
      const json = await response.json();
      if (!response.ok) { setRows(null); setMessage(json.error || "기록을 불러오지 못했습니다."); }
      else { setRows(json.rows); if (!json.rows.length) setMessage("아직 기록이 없습니다."); }
    } catch { setMessage("기록을 불러오지 못했습니다."); }
    setLoading(false);
  };
  return (
    <section className="pin-manager usage-log">
      <h3>외부 API 사용 기록</h3>
      <p>한국투자증권 토큰 발급과 시세 조회, 그리고 그 원인이 된 방문을 최근 200건까지 보여줍니다. 30일이 지난 기록은 지워집니다.</p>
      <button type="button" disabled={!secret || loading} onClick={load}>{loading ? "불러오는 중…" : rows ? "새로고침" : "기록 불러오기"}</button>
      <p role="status">{secret ? message : "인증키를 입력하면 볼 수 있습니다."}</p>
      {rows && rows.length > 0 && (
        <div className="usage-table">
          <table>
            <thead><tr><th>시각</th><th>내용</th><th>종목</th><th>방문자</th></tr></thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row.at + index} className={row.action === "token-issued" ? "is-token" : undefined}>
                  <td>{when(row.at)}</td>
                  <td>{labels[row.action] ?? row.action}{row.detail ? <small> · {row.detail}</small> : null}</td>
                  <td>{row.code ?? "—"}</td>
                  <td title={row.agent ?? undefined}>{row.action === "chart-request" ? [row.country, row.ip, agentName(row.agent), row.referer].filter(Boolean).join(" · ") : "서버"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
