"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { mainNav } from "@/lib/nav";

export function NavList({ pathname, vertical = false, onNavigate }) {
  return (
    <ul className={vertical ? "flex flex-col" : "flex items-center gap-4 xl:gap-7"}>
      {mainNav.map(({ href, label }) => {
        const active = pathname === href;
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={
                vertical
                  ? `flex min-h-12 items-center border-l-4 px-4 font-medium ${active ? "border-brand bg-soft text-brand" : "border-transparent"}`
                  : `inline-flex min-h-11 items-center border-b-2 text-xs font-semibold uppercase hover:text-brand ${active ? "border-brand text-brand" : "border-transparent"}`
              }
            >
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function NavLinks(props) {
  return <NavList pathname={usePathname()} {...props} />;
}
