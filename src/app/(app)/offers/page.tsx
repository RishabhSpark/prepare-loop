import { PageHeader } from "@/components/page-header";
import { diffDays } from "@/core/dates";
import { bestOffers, offerTotals } from "@/core/offers";
import { getDb } from "@/db/client";
import { listApplications } from "@/db/repos/applications";
import { listOffers } from "@/db/repos/offers";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";
import { Offers } from "./offers";

export const metadata = { title: "Offers" };

export default async function OffersPage() {
  const userId = await requireUserId();
  const db = await getDb();
  const { today } = await loadUserContext(db, userId);
  const offers = await listOffers(db, userId);
  const withOffer = new Set(offers.map((o) => o.applicationId));
  const applications = (await listApplications(db, userId))
    .sort((a, b) => Number(b.stage === "offer") - Number(a.stage === "offer"))
    .map((a) => ({
      id: a.id,
      label: `${a.companyName} — ${a.role}${withOffer.has(a.id) ? " (has an offer)" : ""}`,
    }));

  return (
    <>
      <PageHeader title="Offers" description="Compare offers side by side." />
      <Offers
        applications={applications}
        best={bestOffers(offers)}
        mixedCurrencies={new Set(offers.map((o) => o.currency)).size > 1}
        offers={offers.map((o) => {
          const days = o.deadlineDate ? diffDays(today, o.deadlineDate) : null;
          return {
            id: o.id,
            applicationId: o.applicationId,
            companyName: o.companyName,
            role: o.role,
            currency: o.currency,
            base: o.base,
            bonus: o.bonus,
            equityTotal: o.equityTotal,
            equityVestingYears: o.equityVestingYears,
            signOn: o.signOn,
            otherNotes: o.otherNotes,
            deadlineDate: o.deadlineDate,
            ...offerTotals(o),
            deadlineLabel:
              o.deadlineDate === null
                ? null
                : `${o.deadlineDate} (${days! < 0 ? "passed" : days === 0 ? "today" : `${days} days left`})`,
          };
        })}
      />
    </>
  );
}
