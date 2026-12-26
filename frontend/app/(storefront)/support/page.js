import Link from "next/link";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/States";
import { ContactDetails } from "@/features/content/ContactDetails";
import { policyLinks } from "@/lib/nav";
import { pageMetadata } from "@/lib/seo.mjs";

export const metadata = pageMetadata("Support", "/support", "Help with orders, delivery, warranty and returns.");

const help = [{ href: "/faqs", label: "Frequently asked questions" }, ...policyLinks];

export default function Page() {
  return (
    <div className="shell max-w-3xl py-8">
      <h1 className="mb-4 text-2xl font-semibold sm:text-3xl">Support</h1>
      <ul className="mb-8 grid gap-3 sm:grid-cols-2">
        {help.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className="flex min-h-14 items-center rounded-xl bg-soft px-4 font-semibold hover:bg-blue-50">
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
      <h2 className="mb-3 text-lg font-semibold">Contact us</h2>
      <Suspense fallback={<Skeleton className="h-48 rounded-xl" />}>
        <ContactDetails />
      </Suspense>
    </div>
  );
}
