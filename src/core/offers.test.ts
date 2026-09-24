import { describe, expect, it } from "vitest";
import { bestOffers, offerTotals } from "./offers";

const offer = (
  id: string,
  extra: Partial<Parameters<typeof offerTotals>[0]> & { currency?: string } = {},
) => ({
  id,
  currency: "USD",
  base: 150_000,
  bonus: 15_000,
  equityTotal: 200_000,
  equityVestingYears: 4,
  signOn: 20_000,
  ...extra,
});

describe("offerTotals", () => {
  it("spreads equity evenly and adds the sign-on to the first year", () => {
    expect(offerTotals(offer("a"))).toEqual({
      equityPerYear: 50_000,
      annual: 215_000,
      firstYear: 235_000,
    });
  });

  it("handles no equity and a zero vesting period", () => {
    expect(offerTotals(offer("a", { equityTotal: 0, equityVestingYears: 0, signOn: 0 }))).toEqual({
      equityPerYear: 0,
      annual: 165_000,
      firstYear: 165_000,
    });
  });
});

describe("bestOffers", () => {
  it("picks the best annual and first-year offers separately", () => {
    const steady = offer("steady", { base: 180_000, signOn: 0 }); // annual 245k, first 245k
    const bonusy = offer("bonusy", { base: 160_000, signOn: 100_000 }); // annual 225k, first 325k
    expect(bestOffers([steady, bonusy])).toEqual({ annual: "steady", firstYear: "bonusy" });
  });

  it("doesn't compare across currencies or single offers", () => {
    expect(bestOffers([offer("a"), offer("b", { currency: "EUR" })])).toEqual({
      annual: null,
      firstYear: null,
    });
    expect(bestOffers([offer("a")])).toEqual({ annual: null, firstYear: null });
  });
});
