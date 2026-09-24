"use client";

import { Download, Eye } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export type PresetItem = {
  id: string;
  label: string;
  description: string;
  /** Where to see just this list's items, if the page can filter by it. */
  href?: string;
};
export type ImportOutcome = { error?: string; message?: string };

export function ImportPresets({
  title,
  items,
  action,
}: {
  title: string;
  items: PresetItem[];
  action: (id: string) => Promise<ImportOutcome>;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <Card className="py-4">
      <CardContent className="flex flex-col gap-3 px-4">
        <p className="text-sm font-medium">{title}</p>
        <ul className="flex flex-col gap-2 md:flex-row md:flex-wrap">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 rounded-lg border p-3">
              <div className="min-w-0">
                <p className="text-sm font-medium">{item.label}</p>
                <p className="text-muted-foreground text-xs">{item.description}</p>
              </div>
              {item.href && (
                <Button variant="ghost" size="sm" asChild>
                  <Link href={item.href} scroll={false} aria-label={`View ${item.label}`}>
                    <Eye /> View
                  </Link>
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    const res = await action(item.id);
                    if (res.error) toast.error(res.error);
                    else toast.success(res.message ?? "Imported.");
                  })
                }
              >
                <Download /> Import
              </Button>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
