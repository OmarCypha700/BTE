import { DM_Serif_Display, Inter } from "next/font/google";
import { Suspense } from "react";

import { RouteFocus } from "@/components/ui/RouteFocus";

import { indexable, noIndex, siteUrl } from "@/lib/seo.mjs";

import "./globals.css";

// latin-ext carries the cedi sign (₵).
const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter" });
const display = DM_Serif_Display({ weight: "400", subsets: ["latin"], variable: "--font-display-serif" });

export const metadata = {
  title: { default: "Phones, laptops and tablets", template: "%s | Phones, laptops and tablets" },
  description: "Phones, laptops and tablets in Ghana.",
  metadataBase: new URL(siteUrl),
  // Search engines stay out until the owner approves launch (SITE_INDEXABLE).
  ...(!indexable && { robots: noIndex }),
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${display.variable}`}>
      <body className="flex min-h-dvh flex-col font-sans antialiased">
        {children}
        <Suspense>
          <RouteFocus />
        </Suspense>
      </body>
    </html>
  );
}
