"use client";

import { Boxes, ChartColumn, ExternalLink, FileText, LayoutDashboard, LogOut, Menu, Package, ShoppingBag, Tags, Truck, UserRound, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef } from "react";

const links = [
  ["/admin/overview", "Overview", LayoutDashboard],
  ["/admin/orders", "Orders", ShoppingBag],
  ["/admin/products", "Products", Package],
  ["/admin/inventory", "Inventory", Boxes],
  ["/admin/catalogue", "Categories and brands", Tags],
  ["/admin/delivery", "Delivery", Truck],
  ["/admin/content", "Content", FileText],
  ["/admin/reports", "Reports", ChartColumn],
];

const item = "flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-sm font-semibold hover:bg-white";

function Links({ onNavigate }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="min-h-0 flex-1 overflow-y-auto p-2">
      <ul className="space-y-1">
        {links.map(([href, label, Icon]) => (
          <li key={href}>
            <Link href={href} onClick={onNavigate} aria-current={pathname.startsWith(href) ? "page" : undefined} className={`${item} aria-[current=page]:bg-white aria-[current=page]:text-brand`}>
              <Icon aria-hidden="true" className="size-5 shrink-0" />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function ViewStore({ onNavigate }) {
  return (
    <Link href="/" onClick={onNavigate} className={item}>
      <ExternalLink aria-hidden="true" className="size-5 shrink-0" />
      View store
    </Link>
  );
}

/** The avatar and its dropdown. The browser handles Escape and clicks outside. */
function AccountMenu({ user, onSignOut, className, showEmail = false }) {
  const id = useId();
  const menu = useRef(null);
  return (
    <>
      <button type="button" popoverTarget={id} aria-label={`Account: ${user.email}`} className={className}>
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-white uppercase">
          {(user.full_name || user.email)[0]}
        </span>
        {showEmail && <span className="min-w-0 truncate text-sm">{user.full_name || user.email}</span>}
      </button>
      <div ref={menu} id={id} popover="auto" className="menu-popover w-60 rounded-xl border border-line bg-white p-2 text-ink shadow-lg">
        <p className="border-b border-line px-3 pt-1 pb-2 text-xs break-all text-muted">Signed in as {user.email}</p>
        <Link href="/account" onClick={() => menu.current.hidePopover()} className={`${item} mt-1 hover:bg-soft`}>
          <UserRound aria-hidden="true" className="size-5 shrink-0" />
          Account settings
        </Link>
        <button type="button" onClick={onSignOut} className={`${item} hover:bg-soft`}>
          <LogOut aria-hidden="true" className="size-5 shrink-0" />
          Sign out
        </button>
      </div>
    </>
  );
}

/** A sidebar on wide screens; below that, a top bar with a slide-in drawer. */
export function AdminNav({ user, onSignOut }) {
  const drawer = useRef(null);
  const close = () => drawer.current?.close();

  // The drawer has no place beside the sidebar, so close it if the screen widens.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const onChange = () => desktop.matches && close();
    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-soft px-2 py-1 lg:hidden">
        <button type="button" aria-label="Open menu" aria-haspopup="dialog" onClick={() => drawer.current.showModal()} className="grid size-11 place-items-center">
          <Menu aria-hidden="true" />
        </button>
        <p className="mr-auto font-bold">Store admin</p>
        <AccountMenu user={user} onSignOut={onSignOut} className="grid size-11 place-items-center rounded-full" />
      </header>
      <dialog ref={drawer} aria-label="Menu" onClick={(event) => event.target === drawer.current && close()} className="slide-in m-0 h-dvh max-h-none w-[min(18rem,85vw)] bg-soft p-0 text-ink open:flex open:flex-col lg:hidden">
        <div className="flex items-center justify-between border-b border-line px-4 py-2">
          <p className="font-bold">Store admin</p>
          <button type="button" aria-label="Close menu" onClick={close} className="grid size-11 place-items-center">
            <X aria-hidden="true" />
          </button>
        </div>
        <Links onNavigate={close} />
        <div className="border-t border-line p-2">
          <ViewStore onNavigate={close} />
        </div>
      </dialog>
      <aside aria-label="Sidebar" className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-soft lg:flex">
        <p className="px-5 py-4 font-bold">Store admin</p>
        <Links />
        <div className="border-t border-line p-2">
          <ViewStore />
          <AccountMenu user={user} onSignOut={onSignOut} showEmail className="flex min-h-12 w-full items-center gap-3 rounded-md px-2 text-left hover:bg-white" />
        </div>
      </aside>
    </>
  );
}
