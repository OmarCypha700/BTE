import Link from "next/link";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/States";
import { companyLinks, mainNav, policyLinks } from "@/lib/nav";
import { getStoreSettings, showPending } from "@/lib/settings";
import { whatsappUrl } from "@/lib/settings-shape.mjs";

const linkClass = "inline-flex min-h-9 items-center text-sm text-gray-300 hover:text-white";

function LinkColumn({ title, links }) {
  return (
    <nav aria-label={title}>
      <h2 className="mb-2 text-sm font-bold uppercase">{title}</h2>
      <ul>
        {links.map((link) => (
          <li key={link.href}>
            <Link href={link.href} className={linkClass}>
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Detail({ label, value, href }) {
  if (!value && !showPending) return null;
  return (
    <li className="text-sm break-words text-gray-300">
      <span className="text-gray-400">{label}: </span>
      {value ? (
        href ? (
          <a href={href} className="underline-offset-2 hover:text-white hover:underline">
            {value}
          </a>
        ) : (
          value
        )
      ) : (
        <span className="text-amber-300">pending owner input</span>
      )}
    </li>
  );
}

async function StoreIdentity() {
  const settings = await getStoreSettings();
  return (
    <>
      <p className="text-lg font-bold uppercase">{settings.store_name || "Your store"}</p>
      <p className="mt-2 max-w-xs text-sm text-gray-300">
        {settings.description || "Phones, laptops and tablets in Ghana."}
      </p>
      <ul className="mt-4 space-y-2">
        <Detail label="Phone" value={settings.phone} href={`tel:${settings.phone.replace(/\s/g, "")}`} />
        <Detail label="WhatsApp" value={settings.whatsapp_number} href={whatsappUrl(settings.whatsapp_number) || undefined} />
        <Detail label="Email" value={settings.email} href={`mailto:${settings.email}`} />
        <Detail label="Address" value={settings.address} />
      </ul>
      <ul className="mt-4 flex flex-wrap gap-4">
        {settings.social_links.map((link) => (
          <li key={link.label}>
            <a href={link.url} rel="noopener noreferrer" target="_blank" className={linkClass}>
              {link.label}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

async function Copyright() {
  const { store_name: name } = await getStoreSettings();
  const owner = name || (showPending ? "Store name pending" : "");
  return `© ${new Date().getFullYear()} ${owner}`.trim();
}

export function Footer() {
  return (
    <footer className="mt-16 bg-ink text-white">
      <div className="shell grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="min-h-48">
          <Suspense fallback={<Skeleton className="h-24 w-48 opacity-20" />}>
            <StoreIdentity />
          </Suspense>
        </div>
        <LinkColumn title="Shop" links={mainNav.slice(1, 5)} />
        <LinkColumn title="Help" links={companyLinks} />
        <LinkColumn title="Policies" links={policyLinks} />
      </div>
      <p className="shell min-h-12 border-t border-white/10 py-4 text-xs text-gray-400">
        <Suspense fallback={null}>
          <Copyright />
        </Suspense>
      </p>
    </footer>
  );
}
