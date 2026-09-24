import { PageHeader } from "@/components/page-header";
import { TabsNav } from "@/components/tabs-nav";
import { getDb } from "@/db/client";
import { listCompanies } from "@/db/repos/companies";
import { requireUserId } from "@/lib/session";
import { Companies } from "./companies";

const TABS = ["board", "table", "companies", "contacts"] as const;
type Tab = (typeof TABS)[number];

export default async function ApplicationsPage(props: PageProps<"/applications">) {
  const userId = await requireUserId();
  const params = await props.searchParams;
  const db = getDb();
  const tab: Tab = TABS.includes(params.tab as Tab) ? (params.tab as Tab) : "board";

  return (
    <>
      <PageHeader title="Applications" description="Your pipeline, companies and contacts." />
      <TabsNav
        active={tab}
        tabs={[
          { key: "board", label: "Board", href: "/applications" },
          { key: "table", label: "Table", href: "/applications?tab=table" },
          { key: "companies", label: "Companies", href: "/applications?tab=companies" },
          { key: "contacts", label: "Contacts", href: "/applications?tab=contacts" },
        ]}
      />
      {tab === "companies" && (
        <Companies
          companies={listCompanies(db, userId).map((c) => ({
            id: c.id,
            name: c.name,
            tier: c.tier,
            website: c.website,
            notes: c.notes,
            applicationCount: 0,
          }))}
        />
      )}
    </>
  );
}
