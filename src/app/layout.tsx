import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Offer Loop",
  description: "Interview prep and job search tracker",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
