import { PageHeader } from "@/components/page-header";

export function ComingSoon({ title, phase }: { title: string; phase: number }) {
  return (
    <>
      <PageHeader title={title} />
      <p className="text-muted-foreground text-sm">This page arrives in Phase {phase}.</p>
    </>
  );
}
