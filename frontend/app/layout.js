import { DM_Serif_Display, Inter } from "next/font/google";
import { Suspense } from "react";

import { BrandColor } from "@/components/layout/BrandColor";
import { RouteFocus } from "@/components/ui/RouteFocus";
import { indexable, noIndex, siteUrl } from "@/lib/seo.mjs";
import { getStoreName } from "@/lib/settings";

import "./globals.css";

// latin-ext carries the cedi sign (₵).
const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter" });
const display = DM_Serif_Display({ weight: "400", subsets: ["latin"], variable: "--font-display-serif" });

const CATEGORIES = "Phones, laptops and tablets";

export async function generateMetadata() {
  const name = await getStoreName();
  return {
    title: { default: name ? `${name} | ${CATEGORIES}` : CATEGORIES, template: `%s | ${name || CATEGORIES}` },
    description: "Phones, laptops and tablets in Ghana.",
    metadataBase: new URL(siteUrl),
    // Search engines stay out until the owner approves launch (SITE_INDEXABLE).
    ...(!indexable && { robots: noIndex }),
  };
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${display.variable}`}>
      <body className="flex min-h-dvh flex-col font-sans antialiased">
        <Suspense>
          <BrandColor />
        </Suspense>
        {children}
        <Suspense>
          <RouteFocus />
        </Suspense>
      </body>
    </html>
  );
}
