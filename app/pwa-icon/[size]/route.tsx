import { appIcon } from "@/lib/app-icon";

const sizes: Record<string, [number, boolean]> = { "192": [192, false], "512": [512, false], "512-maskable": [512, true] };
export function generateStaticParams() {
  return Object.keys(sizes).map((size) => ({ size }));
}
export async function GET(_request: Request, { params }: { params: Promise<{ size: string }> }) {
  const found = sizes[(await params).size];
  if (!found) return new Response("Not found", { status: 404 });
  return appIcon(found[0], found[1]);
}
