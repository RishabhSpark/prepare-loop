import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "@/components/shell/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";
import { Geist } from "next/font/google";
import { cn } from "@/lib/utils";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

/**
 * The public address, so link previews (opengraph-image.png) get absolute URLs: AUTH_URL when
 * set, else Vercel's production domain, else localhost for development.
 */
function siteUrl() {
  if (process.env.AUTH_URL) return new URL(process.env.AUTH_URL);
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return new URL(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }
  return new URL("http://localhost:3000");
}

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title: { default: "Prepare Loop", template: "%s · Prepare Loop" },
  description: "Interview prep and job search, on a loop.",
  applicationName: "Prepare Loop",
  openGraph: { siteName: "Prepare Loop", type: "website" },
};

/** The browser chrome around the app on phones, matching each theme's background. */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={cn("font-sans", geist.variable)}>
      <body className="min-h-screen antialiased">
        <ThemeProvider>
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
