import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { ReviewKind, ReviewScope } from "../constants";
import { monthStart, weekStart } from "../calc/time";
import { monthBounds, monthlyReport, weekBounds, weeklyReport, type MonthlyReport, type PeriodReport, type ReportTrade } from "../reports";
import { loadTradeFacts } from "./facts";

/** Weekly/monthly review reads: which periods have trades, and the computed report for one period. */

export type ReviewRow = typeof schema.tjReviews.$inferSelect;

export type ReviewPeriodSummary = { periodStart: string; trades: number; review: ReviewRow | null };

function scopeAssetClasses(scope: ReviewScope): ("forex" | "crypto")[] {
  return scope === "forex" ? ["forex"] : scope === "crypto" ? ["crypto"] : ["forex", "crypto"];
}

export async function listReviewPeriods(kind: ReviewKind, scope: ReviewScope): Promise<ReviewPeriodSummary[]> {
  const classes = scopeAssetClasses(scope);
  const facts = (await Promise.all(classes.map((assetClass) => loadTradeFacts({ assetClass })))).flat();
  const keyOf = kind === "weekly" ? weekStart : monthStart;
  const counts = new Map<string, number>();
  for (const t of facts) {
    const key = keyOf(t.tradeDate);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const reviews = await db()
    .select()
    .from(schema.tjReviews)
    .where(and(eq(schema.tjReviews.kind, kind), eq(schema.tjReviews.scope, scope)));
  const reviewByStart = new Map(reviews.map((r) => [r.periodStart, r]));
  // Periods with trades, plus any period that already has a review (in case trades were later removed).
  const starts = new Set([...counts.keys(), ...reviews.map((r) => r.periodStart)]);
  return [...starts]
    .map((periodStart) => ({ periodStart, trades: counts.get(periodStart) ?? 0, review: reviewByStart.get(periodStart) ?? null }))
    .sort((a, b) => b.periodStart.localeCompare(a.periodStart));
}

export async function getReview(kind: ReviewKind, scope: ReviewScope, periodStart: string): Promise<ReviewRow | null> {
  const [row] = await db()
    .select()
    .from(schema.tjReviews)
    .where(and(eq(schema.tjReviews.kind, kind), eq(schema.tjReviews.scope, scope), eq(schema.tjReviews.periodStart, periodStart)))
    .limit(1);
  return row ?? null;
}

export async function getReviewBySlug(slug: string): Promise<ReviewRow | null> {
  const [row] = await db().select().from(schema.tjReviews).where(eq(schema.tjReviews.slug, slug)).limit(1);
  return row ?? null;
}

export type ReviewReportData = { kind: ReviewKind; scope: ReviewScope; report: PeriodReport | MonthlyReport; review: ReviewRow | null };

export async function loadReviewReport(kind: ReviewKind, scope: ReviewScope, periodStart: string): Promise<ReviewReportData> {
  const classes = scopeAssetClasses(scope);
  const { from, to } = kind === "weekly" ? weekBounds(periodStart) : monthBounds(periodStart);
  const facts = (await Promise.all(classes.map((assetClass) => loadTradeFacts({ assetClass, from, to })))).flat() as ReportTrade[];
  const report = kind === "weekly" ? weeklyReport(facts, periodStart) : monthlyReport(facts, periodStart);
  const review = await getReview(kind, scope, periodStart);
  return { kind, scope, report, review };
}
