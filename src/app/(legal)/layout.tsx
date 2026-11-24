import Link from "next/link";
import { BrandName } from "@/components/brand";
import { LegalLinks } from "@/components/legal";

/** A public shell for the legal pages: they must be readable without signing in. */
export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col gap-8 px-4 py-8">
      <header>
        <Link href="/" className="inline-flex">
          <BrandName />
        </Link>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="text-muted-foreground border-t pt-4 text-xs">
        <LegalLinks className="flex gap-4" />
      </footer>
    </div>
  );
}
