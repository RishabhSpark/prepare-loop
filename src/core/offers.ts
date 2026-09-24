export type OfferAmounts = {
  base: number;
  bonus: number;
  /** Total equity grant value over the vesting period. */
  equityTotal: number;
  equityVestingYears: number;
  signOn: number;
};

export type OfferTotals = {
  equityPerYear: number;
  /** Recurring yearly compensation: base + bonus + equity per year. */
  annual: number;
  /** First-year compensation: annual + sign-on. */
  firstYear: number;
};

/** Yearly and first-year totals, assuming equity vests evenly over the vesting period. */
export function offerTotals(o: OfferAmounts): OfferTotals {
  const equityPerYear =
    o.equityVestingYears > 0 ? Math.round(o.equityTotal / o.equityVestingYears) : 0;
  const annual = o.base + o.bonus + equityPerYear;
  return { equityPerYear, annual, firstYear: annual + o.signOn };
}

/**
 * The ids of the highest annual and first-year offers — compared only when every offer uses
 * the same currency (no exchange rates are assumed).
 */
export function bestOffers<T extends OfferAmounts & { id: string; currency: string }>(
  offers: T[],
): { annual: string | null; firstYear: string | null } {
  if (offers.length < 2 || new Set(offers.map((o) => o.currency)).size > 1) {
    return { annual: null, firstYear: null };
  }
  const withTotals = offers.map((o) => ({ id: o.id, ...offerTotals(o) }));
  const top = (key: "annual" | "firstYear") =>
    withTotals.reduce((best, o) => (o[key] > best[key] ? o : best)).id;
  return { annual: top("annual"), firstYear: top("firstYear") };
}
