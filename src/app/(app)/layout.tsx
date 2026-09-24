import { requireUserId } from "@/lib/session";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requireUserId();
  return <>{children}</>;
}
