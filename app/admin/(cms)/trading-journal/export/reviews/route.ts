import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/auth/dal";
import type { ReviewKind } from "@/lib/journal/constants";
import { exportReviews, toCsv } from "@/lib/journal/server/export";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }
  const params = request.nextUrl.searchParams;
  const format = params.get("format") === "csv" ? "csv" : "json";
  const kind = (params.get("kind") as ReviewKind | null) ?? undefined;
  const rows = await exportReviews(kind);
  if (format === "csv") return new NextResponse(toCsv(rows), { headers: { "Content-Type": "text/csv", "Content-Disposition": 'attachment; filename="reviews.csv"' } });
  return NextResponse.json(rows);
}
