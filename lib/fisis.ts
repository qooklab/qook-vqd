import { issuerCode } from "./pinned-stocks";
import { numeric, solvencyLabels, type Solvency } from "./research-model";
import { withUpstreamTimeout } from "./request-timeout";

/**
 * FSS financial statistics (FISIS) Open API: regulatory capital ratios for financial issuers.
 * Company, table and account codes are not published, so they are looked up by name at run time.
 */
type Target = { part: string; name: RegExp; kind: Solvency["kind"] };
const holding = (name: RegExp): Target => ({ part: "L", name, kind: "cet1" });
/** part: FISIS sector code (A bank, L financial holding, H life insurer, I non-life insurer). */
export const solvencyTargets: Readonly<Record<string, Target>> = {
  "105560": holding(/KB금융|케이비금융/i),
  "055550": holding(/신한금융|신한지주/),
  "086790": holding(/하나금융/),
  "316140": holding(/우리금융/),
  "138930": holding(/BNK금융/i),
  "175330": holding(/JB금융/i),
  "139130": holding(/iM금융|아이엠금융|DGB금융|디지비금융/i),
  "024110": { part: "A", name: /중소기업은행|기업은행/, kind: "cet1" },
  "032830": { part: "H", name: /삼성생명/, kind: "kics" },
  "000810": { part: "I", name: /삼성화재/, kind: "kics" },
};
const listPattern = /자본\s*적정성|지급여력|자기자본\s*비율/;
const accountPattern = { cet1: /보통주\s*자본\s*비율/, kics: /지급여력\s*비율/ } as const;
// A value outside these bounds means the wrong table or column was matched, not a real ratio.
const plausible = { cet1: [1, 40], kics: [30, 1000] } as const;

type Row = Record<string, string>;
export class FisisError extends Error {
  constructor(public readonly code: string, detail: string) {
    super(`FISIS [${code}]: ${detail}`);
    this.name = "FisisError";
  }
}
async function call(endpoint: string, params: Record<string, string>): Promise<Row[]> {
  const key = process.env.FISIS_API_KEY?.trim();
  if (!key) throw new FisisError("CONFIG", "FISIS_API_KEY가 설정되지 않았습니다.");
  const url = new URL(`https://fisis.fss.or.kr/openapi/${endpoint}.json`);
  url.search = new URLSearchParams({ lang: "kr", auth: key, ...params }).toString();
  const data = await withUpstreamTimeout("FISIS " + endpoint + " 조회", 10000, async (signal) => {
    const response = await fetch(url, { cache: "no-store", signal });
    if (!response.ok) throw new FisisError("HTTP_" + response.status, "FISIS 서버 응답 오류입니다.");
    return response.json().catch(() => null);
  });
  const result = data?.result;
  if (!result || typeof result.err_cd !== "string") throw new FisisError("INVALID_RESPONSE", "FISIS 응답 형식이 올바르지 않습니다.");
  // Only the provider's own message is surfaced; the request URL carries the key and is never echoed.
  if (result.err_cd !== "000") throw new FisisError(result.err_cd, String(result.err_msg || "조회를 완료하지 못했습니다.").slice(0, 120));
  const list = Array.isArray(result.list) ? result.list : Array.isArray(result.list?.row) ? result.list.row : [];
  return list.filter((row: unknown) => row && typeof row === "object");
}
// Code tables rarely change; one lookup per server instance is enough.
const memo = new Map<string, Promise<Row[]>>();
function codes(endpoint: string, params: Record<string, string>) {
  const id = endpoint + JSON.stringify(params);
  let pending = memo.get(id);
  if (!pending) {
    pending = call(endpoint, params);
    memo.set(id, pending);
    pending.catch(() => memo.delete(id));
  }
  return pending;
}
async function locate(target: Target) {
  const company = (await codes("companySearch", { partDiv: target.part })).find(
    (row) => target.name.test(row.finance_nm || "") && !/\[폐\]|\(구\)/.test(row.finance_nm),
  );
  if (!company) return { detail: "FISIS 금융회사 목록에서 회사를 찾지 못했습니다." };
  const lists = (await codes("statisticsListSearch", { lrgDiv: target.part, smlDiv: "C" }))
    .filter((row) => listPattern.test(row.list_nm || ""))
    .slice(0, 4);
  for (const list of lists) {
    const accounts = (await codes("accountListSearch", { listNo: list.list_no })).filter((row) =>
      accountPattern[target.kind].test(row.account_nm || ""),
    );
    // Insurers report the ratio before and after transitional measures; the regulatory figure is the latter.
    // An insurer that applies no transitional measure may report only the former, so it stays as a fallback.
    const after = (row: Row) => (/경과조치\s*(적용\s*)?후/.test(row.account_nm) ? 0 : 1);
    if (accounts.length) return { company, list, accounts: [...accounts].sort((a, b) => after(a) - after(b)) };
  }
  return { company, detail: "FISIS 통계표에서 해당 비율 항목을 찾지 못했습니다." };
}
const month = (now: number, back: number) => {
  const date = new Date(now);
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() - back);
  return date.toISOString().slice(0, 7).replace("-", "");
};
/** null: not a covered financial issuer, or no key configured. A result without a value explains why in detail. */
export async function solvency(code: string, now = Date.now()): Promise<Solvency | null> {
  const target = solvencyTargets[issuerCode(code)];
  if (!target || !process.env.FISIS_API_KEY?.trim()) return null;
  const found = await locate(target);
  const base = { kind: target.kind, company: found.company?.finance_nm ?? null, checkedAt: new Date(now).toISOString() };
  if (!found.accounts) return { ...base, value: null, baseMonth: null, detail: found.detail };
  const [low, high] = plausible[target.kind];
  for (const account of found.accounts) {
    const rows = await call("statisticsInfoSearch", {
      financeCd: found.company.finance_cd, listNo: found.list.list_no, accountCd: account.account_cd,
      term: "Q", startBaseMm: month(now, 18), endBaseMm: month(now, 0),
    });
    const latest = rows
      .filter((row) => row.account_cd === account.account_cd && /^\d{6}$/.test(row.base_month || ""))
      .sort((a, b) => b.base_month.localeCompare(a.base_month));
    for (const row of latest) {
      // Value columns are named a, b, c… and differ by table; take the first that is a ratio in range.
      for (const column of Object.keys(row).filter((name) => /^[a-z]$/.test(name)).sort()) {
        const value = numeric(row[column]);
        if (value !== null && value >= low && value <= high)
          return { ...base, value, baseMonth: row.base_month, table: found.list.list_nm, account: account.account_nm };
      }
    }
  }
  return { ...base, value: null, baseMonth: null, detail: `FISIS 최근 18개월 ${solvencyLabels[target.kind]} 공시값을 확인하지 못했습니다.` };
}
