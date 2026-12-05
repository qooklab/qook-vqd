import { after } from "next/server";
import { db } from "./db";
import { calculate } from "./stocks";
import { watchlist } from "./market-screen";
import { readResearchMap, updateResearch } from "./research";
import { deriveResearch, researchFresh } from "./research-model";

/** Tracked stocks with their stored quotes and scores, shared by the home summary and the watchlist page. */
export async function watchRows() {
  const universe = await watchlist();
  const codes = universe.stocks.map((s) => s[1]);
  const client = db();
  const result = client ? await client.from("stock_latest").select("*").in("code", codes) : null;
  let researchError = "";
  const research = await readResearchMap(codes).catch((error: unknown) => {
    researchError = error instanceof Error ? error.message : "평가 근거 조회 실패";
    return new Map();
  });
  const tracked = new Set(codes);
  const pending = (result?.data || []).filter((r) => tracked.has(r.code) && !researchFresh(research.get(r.code) || null));
  const collecting = !!client && !researchError && !!process.env.DART_API_KEY && pending.length > 0;
  // Stale research is refreshed after the response is sent, a few stocks per visit.
  if (collecting) {
    after(async () => {
      await Promise.allSettled(pending.slice(0, 6).map((r) => updateResearch(r.code)));
    });
  }
  const rows = universe.stocks
    .map(([name, code]) => {
      const raw = result?.data?.find((x) => x.code === code) || {};
      const enriched = { ...raw, ...deriveResearch({ ...raw, code }, research.get(code) || null).fields };
      return { reason: universe.reasons[code], name, code, ...enriched, ...calculate(enriched) };
    })
    .sort((a, b) => b.assessed - a.assessed);
  return {
    universe,
    rows,
    researchError,
    connected: !!client,
    failed: !!result?.error,
    available: !!client && !result?.error && !researchError,
    remaining: collecting ? pending.length : 0,
  };
}
