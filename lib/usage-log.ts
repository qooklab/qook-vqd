import { db } from "./db";

export type Visitor = { ip: string | null; country: string | null; agent: string | null; referer: string | null };
export type UsageEvent = { service: "kis" | "site"; action: string; code?: string; detail?: string; visitor?: Visitor };

/** Keeps the network part of an address and hides the rest, so a visit can be told apart without storing who it was. */
export function maskIp(ip: string | null) {
  if (!ip) return null;
  const first = ip.split(",")[0].trim();
  if (first.includes(":")) return first.split(":").slice(0, 3).join(":") + ":…";
  const parts = first.split(".");
  return parts.length === 4 ? `${parts[0]}.${parts[1]}.*.*` : null;
}

export function visitorOf(request: Request): Visitor {
  const header = (name: string) => request.headers.get(name);
  let referer: string | null = null;
  try { const raw = header("referer"); if (raw) referer = new URL(raw).pathname.slice(0, 120); } catch {}
  return {
    ip: maskIp(header("x-forwarded-for") || header("x-real-ip")),
    country: header("x-vercel-ip-country"),
    agent: header("user-agent")?.slice(0, 200) ?? null,
    referer,
  };
}

/**
 * Records one call to an outside service. Always writes a line to the server log, and also a row in
 * `api_usage_log` when that table exists (supabase/api_usage_log.sql). Never throws: logging must not break a page.
 */
export async function logUsage(event: UsageEvent) {
  const row = {
    service: event.service,
    action: event.action,
    code: event.code ?? null,
    detail: event.detail?.slice(0, 200) ?? null,
    ip: event.visitor?.ip ?? null,
    country: event.visitor?.country ?? null,
    agent: event.visitor?.agent ?? null,
    referer: event.visitor?.referer ?? null,
  };
  try {
    console.info("[usage] " + JSON.stringify(row));
    await db()?.from("api_usage_log").insert(row);
  } catch {}
}

/** Rows older than 30 days are removed so the table stays small. */
export async function pruneUsage() {
  try { await db()?.from("api_usage_log").delete().lt("at", new Date(Date.now() - 30 * 86400000).toISOString()); } catch {}
}
