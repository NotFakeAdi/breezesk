/**
 * Sample trading-journal data so the journal can be seen with something in it:
 * a demo prop firm, one EURUSD and one crypto account, a week of trades,
 * three daily journals and one weekly review, all published, and the public
 * journal switched on. Runs once (stops if the demo account exists).
 *
 *   npx tsx scripts/demo/journal.ts            (local)
 *   ENV_FILE=<pulled env> npx tsx scripts/demo/journal.ts
 *
 * Remove later by deleting the "Demo" accounts' trades, the accounts and the firm in the admin.
 */
import "../_env";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../../db/schema";
import { calculateCrypto, type CryptoSpec } from "../../lib/journal/calc/crypto";
import { calculateForex, EURUSD_SPEC } from "../../lib/journal/calc/forex";
import { forexSession } from "../../lib/journal/calc/time";

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
const db = drizzle(pool, { schema, casing: "snake_case" });
const now = new Date();

async function main() {
  const existing = await db.select({ id: schema.tjAccounts.id }).from(schema.tjAccounts).where(eq(schema.tjAccounts.slug, "demo-100k-eurusd"));
  if (existing.length) {
    console.log("Demo journal data is already there.");
    return;
  }

  await db.transaction(async (tx) => {
    const [firm] = await tx.insert(schema.tjPropFirms).values({ name: "Demo Prop Co.", slug: "demo-prop-co", description: "Sample firm for the demo data." }).returning();
    let [eurusd] = await tx.select().from(schema.tjInstruments).where(eq(schema.tjInstruments.symbol, "EURUSD"));
    if (!eurusd) {
      [eurusd] = await tx
        .insert(schema.tjInstruments)
        .values({ assetClass: "forex", symbol: "EURUSD", displayName: "Euro / US Dollar", baseAsset: "EUR", quoteCurrency: "USD", marketType: "forex", settlementCurrency: "USD", contractSize: 100000, tickSize: 0.00001, pipSize: 0.0001, pricePrecision: 5, quantityPrecision: 2, minQuantity: 0.01, quantityUnit: "lots" })
        .returning();
    }
    const [btc] = await tx
      .insert(schema.tjInstruments)
      .values({ assetClass: "crypto", symbol: "BTCUSDT", displayName: "Bitcoin perpetual", baseAsset: "BTC", quoteCurrency: "USDT", marketType: "perpetual", contractType: "linear", settlementCurrency: "USDT", contractSize: 1, tickSize: 0.1, pricePrecision: 1, quantityPrecision: 3, minQuantity: 0.001, quantityUnit: "coins", makerFeeRate: 0.0002, takerFeeRate: 0.0005 })
      .onConflictDoNothing()
      .returning();
    const btcRow = btc ?? (await tx.select().from(schema.tjInstruments).where(eq(schema.tjInstruments.symbol, "BTCUSDT")))[0];

    const [fx] = await tx
      .insert(schema.tjAccounts)
      .values({ slug: "demo-100k-eurusd", firmId: firm.id, nickname: "Demo 100K EURUSD", assetClass: "forex", accountKind: "evaluation", challengeType: "two_step", platform: "MT5", accountSize: 100000, currency: "USD", purchaseDate: "2026-11-15", purchaseFee: 499, purchaseCurrency: "USD", status: "active", startingBalance: 100000, visibility: "public", publicNotes: "Sample account to show how the journal looks." })
      .returning();
    const [cr] = await tx
      .insert(schema.tjAccounts)
      .values({ slug: "demo-50k-crypto", firmId: firm.id, nickname: "Demo 50K Crypto", assetClass: "crypto", marketType: "perpetual", accountKind: "evaluation", challengeType: "one_step", platform: "Exchange", accountSize: 50000, currency: "USDT", purchaseDate: "2026-11-15", purchaseFee: 299, purchaseCurrency: "USD", status: "active", startingBalance: 50000, visibility: "public", publicNotes: "Sample crypto evaluation." })
      .returning();

    const fxRules = { profitTarget: { kind: "percent", value: 10 }, dailyLoss: { kind: "percent", value: 5, basis: "starting_balance" }, maxDrawdown: { kind: "percent", value: 10, mode: "static" }, minTradingDays: 4, consistency: { maxDayShareOfProfitPct: 40 } };
    const crRules = { profitTarget: { kind: "percent", value: 8 }, dailyLoss: { kind: "percent", value: 4, basis: "starting_balance" }, maxDrawdown: { kind: "percent", value: 6, mode: "trailing" }, minTradingDays: 3 };
    const [fxP1] = await tx
      .insert(schema.tjAccountPhases)
      .values([
        { accountId: fx.id, position: 1, name: "Phase 1", kind: "evaluation", status: "active", startedOn: "2026-11-16", startingBalance: 100000, rules: fxRules },
        { accountId: fx.id, position: 2, name: "Phase 2", kind: "evaluation", status: "pending", startingBalance: 100000, rules: { ...fxRules, profitTarget: { kind: "percent", value: 5 } } },
        { accountId: fx.id, position: 3, name: "Funded", kind: "funded", status: "pending", startingBalance: 100000, rules: { dailyLoss: fxRules.dailyLoss, maxDrawdown: fxRules.maxDrawdown } },
      ])
      .returning();
    const [crP1] = await tx
      .insert(schema.tjAccountPhases)
      .values([
        { accountId: cr.id, position: 1, name: "Phase 1", kind: "evaluation", status: "active", startedOn: "2026-11-16", startingBalance: 50000, rules: crRules },
        { accountId: cr.id, position: 2, name: "Funded", kind: "funded", status: "pending", startingBalance: 50000, rules: { dailyLoss: crRules.dailyLoss, maxDrawdown: crRules.maxDrawdown } },
      ])
      .returning();
    await tx.insert(schema.tjTransactions).values([
      { firmId: firm.id, accountId: fx.id, phaseId: fxP1.id, kind: "purchase", amount: 499, currency: "USD", occurredOn: "2026-11-15" },
      { firmId: firm.id, accountId: cr.id, phaseId: crP1.id, kind: "purchase", amount: 299, currency: "USD", occurredOn: "2026-11-15" },
    ]);

    const strategies = await tx
      .insert(schema.tjStrategies)
      .values([
        { kind: "setup", name: "Liquidity sweep", slug: "liquidity-sweep", description: "Reversal after a sweep of the prior session's high or low.", timeframe: "15m" },
        { kind: "setup", name: "Fair value gap", slug: "fair-value-gap", description: "Entry on a return into an imbalance left by displacement.", timeframe: "5m" },
      ])
      .onConflictDoNothing()
      .returning();
    const [sweep, fvg] = strategies.length === 2 ? strategies : await tx.select().from(schema.tjStrategies);
    const mistakes = await tx
      .insert(schema.tjTags)
      .values([
        { kind: "mistake", name: "Entered early", slug: "entered-early" },
        { kind: "mistake", name: "Moved stop", slug: "moved-stop" },
      ])
      .onConflictDoNothing()
      .returning();
    const [early, movedStop] = mistakes.length === 2 ? mistakes : await tx.select().from(schema.tjTags);

    type FxTrade = { day: string; open: string; close: string; dir: "long" | "short"; lots: number; entry: number; exit: number; stop: number; target: number; comm: number; swap?: number; setup: string; mistake?: string; rules: boolean; notes: string; lesson: string };
    const fxTrades: FxTrade[] = [
      { day: "2026-11-16", open: "08:40", close: "11:15", dir: "long", lots: 1, entry: 1.0842, exit: 1.0869, stop: 1.0827, target: 1.0872, comm: 7, setup: sweep.id, rules: true, notes: "Asian low swept at the London open, entry on the first 15m close back inside.", lesson: "Waiting for the close back inside was worth it." },
      { day: "2026-11-17", open: "13:50", close: "14:20", dir: "short", lots: 1.5, entry: 1.0891, exit: 1.0899, stop: 1.0899, target: 1.0865, comm: 10.5, setup: fvg.id, mistake: early.id, rules: false, notes: "Shorted into the New York open before the gap was filled; stopped out.", lesson: "Let the gap fill before entering." },
      { day: "2026-11-18", open: "14:00", close: "16:30", dir: "long", lots: 1, entry: 1.085, exit: 1.0875, stop: 1.083, target: 1.09, comm: 7, swap: -1.5, setup: sweep.id, rules: true, notes: "Clean sweep of Tuesday's low in the overlap; partial target reached.", lesson: "Held through the pullback as planned." },
      { day: "2026-11-19", open: "09:10", close: "15:40", dir: "short", lots: 2, entry: 1.0912, exit: 1.0886, stop: 1.0925, target: 1.088, comm: 14, setup: fvg.id, rules: true, notes: "Bearish displacement at London, short from the gap retest.", lesson: "Best execution of the week." },
      { day: "2026-11-20", open: "10:05", close: "12:30", dir: "long", lots: 1, entry: 1.088, exit: 1.088, stop: 1.0865, target: 1.091, comm: 7, setup: sweep.id, mistake: movedStop.id, rules: false, notes: "Moved the stop to entry too early and was taken out at breakeven.", lesson: "Trail only after structure breaks." },
    ];

    let balance = 100000;
    for (const t of fxTrades) {
      const openedAt = new Date(`${t.day}T${t.open}:00Z`);
      const closedAt = new Date(`${t.day}T${t.close}:00Z`);
      const r = calculateForex({ direction: t.dir, entry: t.entry, exit: t.exit, stop: t.stop, target: t.target, lots: t.lots, accountCurrency: "USD", balanceAtEntry: balance, commission: t.comm, swap: t.swap ?? 0 });
      const [row] = await tx
        .insert(schema.tjTrades)
        .values({
          slug: `eurusd-${t.day}-${t.dir}`,
          assetClass: "forex",
          accountId: fx.id,
          phaseId: fxP1.id,
          instrumentId: eurusd.id,
          direction: t.dir,
          status: "closed",
          publication: "published",
          publishedAt: now,
          tradeDate: t.day,
          openedAt,
          closedAt,
          entryPrice: t.entry,
          exitPrice: t.exit,
          stopLoss: t.stop,
          takeProfit: t.target,
          quantity: t.lots,
          initialRisk: r.initialRisk,
          riskPct: r.riskPct,
          balanceAtEntry: balance,
          plannedRr: r.plannedRR,
          currency: "USD",
          grossPnl: r.gross,
          commission: t.comm,
          financing: t.swap ?? 0,
          netPnl: r.net,
          realizedR: r.realizedR,
          session: forexSession(openedAt),
          timeframe: "15m",
          planFollowed: t.rules ? "yes" : "partial",
          followedRules: t.rules,
          emotionBefore: t.rules ? "Calm" : "Impatient",
          notes: t.notes,
          lesson: t.lesson,
        })
        .returning();
      await tx.insert(schema.tjForexDetails).values({ tradeId: row.id, contractSize: EURUSD_SPEC.contractSize, pipSize: EURUSD_SPEC.pipSize, pips: r.pips, pipValue: r.pipValue });
      await tx.insert(schema.tjTradeStrategies).values({ tradeId: row.id, strategyId: t.setup });
      if (t.mistake) await tx.insert(schema.tjTradeTags).values({ tradeId: row.id, tagId: t.mistake });
      balance += r.net ?? 0;
    }

    const spec: CryptoSpec = { marketType: "perpetual", contractType: "linear", baseAsset: "BTC", quoteCurrency: "USDT", settlementCurrency: "USDT", contractSize: 1, makerFeeRate: 0.0002, takerFeeRate: 0.0005 };
    const crTrades = [
      { day: "2026-11-17", open: "02:30", close: "09:45", dir: "long" as const, qty: 0.5, entry: 91250, exit: 93100, stop: 90400, target: 93500, lev: 10, funding: -4.2, notes: "Range low reclaimed after the Asian flush.", lesson: "Patience at the range low paid." },
      { day: "2026-11-19", open: "16:10", close: "18:00", dir: "short" as const, qty: 0.3, entry: 94800, exit: 95600, stop: 95600, target: 93200, lev: 5, funding: 0, notes: "Faded the breakout; it held and stopped me out.", lesson: "Don't fade strength without a failed retest." },
      { day: "2026-11-20", open: "07:20", close: "20:05", dir: "long" as const, qty: 0.4, entry: 92600, exit: 94150, stop: 91900, target: 94500, lev: 10, funding: -1.8, notes: "Higher low after the Thursday flush, held into the US session.", lesson: "Sized correctly; risk stayed at 0.6%." },
    ];
    let crBalance = 50000;
    for (const t of crTrades) {
      const r = calculateCrypto({ direction: t.dir, entry: t.entry, exit: t.exit, stop: t.stop, target: t.target, quantity: t.qty, accountCurrency: "USDT", balanceAtEntry: crBalance, leverage: t.lev, funding: t.funding }, spec);
      const [row] = await tx
        .insert(schema.tjTrades)
        .values({
          slug: `btcusdt-${t.day}-${t.dir}`,
          assetClass: "crypto",
          accountId: cr.id,
          phaseId: crP1.id,
          instrumentId: btcRow.id,
          direction: t.dir,
          status: "closed",
          publication: "published",
          publishedAt: now,
          tradeDate: t.day,
          openedAt: new Date(`${t.day}T${t.open}:00Z`),
          closedAt: new Date(`${t.day}T${t.close}:00Z`),
          entryPrice: t.entry,
          exitPrice: t.exit,
          stopLoss: t.stop,
          takeProfit: t.target,
          quantity: t.qty,
          initialRisk: r.initialRisk,
          riskPct: r.riskPct,
          balanceAtEntry: crBalance,
          plannedRr: r.plannedRR,
          currency: "USDT",
          grossPnl: r.gross,
          commission: r.fees,
          financing: t.funding,
          netPnl: r.net,
          realizedR: r.realizedR,
          timeframe: "1h",
          planFollowed: t.dir === "short" ? "no" : "yes",
          followedRules: t.dir !== "short",
          notes: t.notes,
          lesson: t.lesson,
        })
        .returning();
      await tx.insert(schema.tjCryptoDetails).values({ tradeId: row.id, marketType: "perpetual", contractType: "linear", contractSize: 1, settlementCurrency: "USDT", leverage: t.lev, marginUsed: r.marginUsed, takerFees: r.fees, fundingFees: t.funding });
      await tx.insert(schema.tjTradeStrategies).values({ tradeId: row.id, strategyId: sweep.id });
      crBalance += r.net ?? 0;
    }

    await tx.insert(schema.tjDailyJournals).values([
      { assetClass: "forex", journalDate: "2026-11-17", publication: "published", publishedAt: now, marketOutlook: "Dollar firm into US data; EURUSD capped below 1.0900.", preMarketPlan: "Only shorts from a filled gap above 1.0890, or nothing.", keyLevels: "1.0900 / 1.0865 / 1.0840", ruleCompliance: "no", psychology: "Restless after a good Monday.", mistakes: "Entered before the gap filled.", lessons: "The plan said wait for the fill.", reflection: "One trade, one avoidable loss. Small size kept it cheap." },
      { assetClass: "forex", journalDate: "2026-11-18", publication: "published", publishedAt: now, marketOutlook: "Range day expected; Tuesday's low the obvious liquidity.", preMarketPlan: "Long from a sweep of 1.0850 with a 15m close back inside.", keyLevels: "1.0830 / 1.0850 / 1.0900", ruleCompliance: "yes", psychology: "Calm, reset after yesterday.", lessons: "Following the written plan made the trade easy to hold.", reflection: "Textbook execution." },
      { assetClass: "forex", journalDate: "2026-11-19", publication: "published", publishedAt: now, marketOutlook: "Bearish displacement overnight; looking for continuation.", preMarketPlan: "Short the London retest of the gap at 1.0910–1.0915.", keyLevels: "1.0925 / 1.0912 / 1.0880", ruleCompliance: "yes", psychology: "Focused.", lessons: "Scaling to 2 lots on an A-grade setup was right.", reflection: "Best day of the week; target nearly reached." },
    ]);

    await tx.insert(schema.tjReviews).values({
      kind: "weekly",
      scope: "forex",
      periodStart: "2026-11-16",
      periodEnd: "2026-11-22",
      slug: "weekly-forex-2026-11-16",
      title: "Week of 16 November",
      publication: "published",
      publishedAt: now,
      reflection: {
        wentWell: "Three clean setups taken exactly as planned, two of them on liquidity sweeps.",
        wentWrong: "Two impatient trades: an early entry on Tuesday and an early stop move on Friday.",
        biggestMistake: "Entering before the gap filled on Tuesday.",
        biggestLesson: "The written plan is the edge; the losses came from leaving it.",
        psychology: "Restless after winning days. A short walk before the session helped on Wednesday.",
        strategy: "Sweeps at the London open worked best; New York entries were weaker.",
        changes: "No entries in the first 15 minutes of New York. Trail only after structure breaks.",
        goals: "Two more trading days for the minimum and stay under 0.5% risk per trade.",
      },
    });

    await tx
      .insert(schema.tjSettings)
      .values({ key: "journal", value: { publicEnabled: true, title: "Trading journal", intro: "My EURUSD and crypto prop-firm trading, trade by trade. Sample data for now.", showCombined: true } })
      .onConflictDoNothing();
  });
  console.log("Demo journal data added.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
