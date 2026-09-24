"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";

/** A search box bound to the `q` URL parameter. */
export function UrlSearch({ placeholder }: { placeholder: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <Input
      type="search"
      placeholder={placeholder}
      aria-label={placeholder}
      defaultValue={params.get("q") ?? ""}
      onChange={(e) => {
        const next = new URLSearchParams(params);
        if (e.target.value) next.set("q", e.target.value);
        else next.delete("q");
        const qs = next.toString();
        router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
      }}
      className="w-full sm:w-56"
    />
  );
}
