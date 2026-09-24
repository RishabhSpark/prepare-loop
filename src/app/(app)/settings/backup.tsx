"use client";

import { Download, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function Backup() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function restore(file: File) {
    if (
      !window.confirm(
        `Restore from "${file.name}"? This replaces ALL your current data with the backup. Export first if you want to keep it.`,
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: await file.text(),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) toast.error(json.error ?? "Restore failed");
      else {
        toast.success("Backup restored.");
        router.refresh();
      }
    } catch {
      toast.error("Restore failed. Check the file and try again.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <Card id="backup">
      <CardHeader>
        <CardTitle>Backup</CardTitle>
        <CardDescription>
          Export everything as a JSON file, or restore from one. Restoring replaces all your current
          data; sign-in details are never included.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Button asChild variant="outline">
          <a href="/api/export" download>
            <Download /> Export JSON
          </a>
        </Button>
        <Button variant="outline" disabled={busy} onClick={() => input.current?.click()}>
          <Upload /> {busy ? "Restoring…" : "Restore from file"}
        </Button>
        <input
          ref={input}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          aria-label="Backup file to restore"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void restore(file);
          }}
        />
      </CardContent>
    </Card>
  );
}
