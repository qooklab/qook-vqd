// Prints the FISIS code tables the capital-ratio lookup depends on, to check lib/fisis.ts name patterns.
// Usage: FISIS_API_KEY=... node scripts/fisis-probe.cjs   (the key is never printed)
const key = process.env.FISIS_API_KEY;
if (!key) { console.error("FISIS_API_KEY 환경변수가 필요합니다."); process.exit(1); }
async function call(endpoint, params) {
  const url = new URL("https://fisis.fss.or.kr/openapi/" + endpoint + ".json");
  url.search = new URLSearchParams({ lang: "kr", auth: key, ...params }).toString();
  const data = await (await fetch(url, { signal: AbortSignal.timeout(15000) })).json();
  if (data?.result?.err_cd !== "000") throw Error(endpoint + " [" + data?.result?.err_cd + "] " + data?.result?.err_msg);
  const list = data.result.list;
  return Array.isArray(list) ? list : list?.row || [];
}
const sectors = { A: ["국내은행", /기업은행/], L: ["금융지주회사", /금융/], H: ["생명보험", /삼성생명/], I: ["손해보험", /삼성화재/] };
(async () => {
  for (const [code, [label, name]] of Object.entries(sectors)) {
    console.log("\n== " + label + " (" + code + ")");
    for (const c of (await call("companySearch", { partDiv: code })).filter((r) => name.test(r.finance_nm))) console.log("  회사", c.finance_cd, c.finance_nm);
    for (const l of (await call("statisticsListSearch", { lrgDiv: code, smlDiv: "C" }))) {
      const hit = /자본\s*적정성|지급여력|자기자본\s*비율/.test(l.list_nm);
      console.log("  통계표", l.list_no, l.list_nm, hit ? "<- 조회 대상" : "");
      if (hit) for (const a of await call("accountListSearch", { listNo: l.list_no })) console.log("      항목", a.account_cd, a.account_nm);
    }
  }
})().catch((error) => { console.error(error.message); process.exit(1); });
