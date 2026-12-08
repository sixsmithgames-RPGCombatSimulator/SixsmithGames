import "server-only";

import { requireAuthorizedOperationsUser } from "@/lib/auth/authorized-user";
import { readStripeList } from "@/lib/operations/live-snapshot";
import { closedPeriod, tampaDate } from "./model";

type StripeCount = { count: number; complete: boolean } | null;
export type StripeHistory = {
  week: { start: string; end: string };
  subscriptions: StripeCount;
  settlements: StripeCount;
  payouts: StripeCount;
};

type BalanceRow = { available_on: number; amount: number; reporting_category: string; status: string };
type PayoutRow = { created: number; livemode: boolean };

/** Reads Stripe's historical subscription list and the last closed week's balance and payout records. */
export async function readStripeHistory(): Promise<StripeHistory | null> {
  const owner = await requireAuthorizedOperationsUser();
  if (owner.isPreview || !/^(sk|rk)_live_/.test(process.env.STRIPE_SECRET_KEY?.trim() ?? "")) return null;

  const week = closedPeriod(tampaDate(), false);
  const utcStart = Date.parse(week.start + "T00:00:00Z") / 1000;
  const utcEnd = Date.parse(week.end + "T00:00:00Z") / 1000 + 2 * 86_400;
  const period = (field: string) => new URLSearchParams({
    [field + "[gte]"]: String(utcStart),
    [field + "[lt]"]: String(utcEnd),
  });
  const within = (unix: number) => {
    const date = tampaDate(new Date(unix * 1000));
    return date >= week.start && date <= week.end;
  };
  const [subscriptions, settlements, payouts] = await Promise.allSettled([
    readStripeList<{ livemode: boolean }>("subscriptions", new URLSearchParams({ status: "all" })),
    readStripeList<BalanceRow>("balance_transactions"),
    readStripeList<PayoutRow>("payouts", period("created")),
  ]);
  return {
    week,
    subscriptions: subscriptions.status === "fulfilled" ? {
      count: subscriptions.value.records.filter((row) => row.livemode).length,
      complete: subscriptions.value.complete,
    } : null,
    settlements: settlements.status === "fulfilled" ? {
      count: settlements.value.records.filter((row) =>
        row.status === "available" && row.amount > 0 && within(row.available_on) &&
        ["charge", "payment"].includes(row.reporting_category)).length,
      complete: settlements.value.complete,
    } : null,
    payouts: payouts.status === "fulfilled" ? {
      count: payouts.value.records.filter((row) => row.livemode && within(row.created)).length,
      complete: payouts.value.complete,
    } : null,
  };
}
