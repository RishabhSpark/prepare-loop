import { PageHeader } from "@/components/page-header";
import { getDb } from "@/db/client";
import { listMocks } from "@/db/repos/mocks";
import { requireUserId } from "@/lib/session";
import { loadUserContext } from "@/lib/user-context";
import { Mocks } from "./mocks";

export const metadata = { title: "Mock interviews" };

export default async function MocksPage() {
  const userId = await requireUserId();
  const db = await getDb();
  const { today } = await loadUserContext(db, userId);
  return (
    <>
      <PageHeader title="Mock interviews" description="Practice rounds, ratings and feedback." />
      <Mocks
        today={today}
        mocks={(await listMocks(db, userId)).map(
          ({ id, date, type, partner, rating, feedback }) => ({
            id,
            date,
            type,
            partner,
            rating,
            feedback,
          }),
        )}
      />
    </>
  );
}
