import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
export const dynamic = "force-dynamic";

/** Recent outside-service calls. Needs the admin key because rows describe visitors. */
export async function GET(request: NextRequest) {
  const headers = { "Cache-Control": "no-store" };
  if (!process.env.CRON_SECRET || request.headers.get("authorization") !== "Bearer " + process.env.CRON_SECRET)
    return NextResponse.json({ error: "인증키를 확인해 주세요." }, { status: 401, headers });
  const client = db();
  if (!client) return NextResponse.json({ error: "데이터 연결이 설정되지 않았습니다." }, { status: 503, headers });
  const { data, error } = await client.from("api_usage_log").select("at,service,action,code,detail,ip,country,agent,referer").order("at", { ascending: false }).limit(200);
  if (error)
    return NextResponse.json({ error: "기록 테이블이 없습니다. Supabase SQL Editor에서 supabase/api_usage_log.sql을 한 번 실행해 주세요." }, { status: 503, headers });
  return NextResponse.json({ rows: data ?? [] }, { headers });
}
