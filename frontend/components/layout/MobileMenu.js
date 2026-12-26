"use client";

import { Menu, X } from "lucide-react";
import { Suspense, useEffect, useRef } from "react";

import { NavLinks, NavList } from "./NavLinks";

export function MobileMenu() {
  const dialog = useRef(null);
  const close = () => dialog.current?.close();

  // The drawer has no place on desktop, so close it if the screen widens.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 64rem)");
    const onChange = () => desktop.matches && close();
    desktop.addEventListener("change", onChange);
    return () => desktop.removeEventListener("change", onChange);
  }, []);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-label="Open menu"
        aria-haspopup="dialog"
        onClick={() => dialog.current.showModal()}
        className="grid size-11 place-items-center"
      >
        <Menu aria-hidden="true" />
      </button>
      <dialog
        ref={dialog}
        aria-label="Menu"
        onClick={(event) => event.target === dialog.current && close()}
        className="slide-in m-0 h-dvh max-h-none w-[min(20rem,85vw)] bg-white p-0 text-ink open:flex open:flex-col"
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-2">
          <p className="font-semibold">Menu</p>
          <button type="button" aria-label="Close menu" onClick={close} className="grid size-11 place-items-center">
            <X aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto py-2">
          <Suspense fallback={<NavList vertical onNavigate={close} />}>
            <NavLinks vertical onNavigate={close} />
          </Suspense>
        </nav>
      </dialog>
    </div>
  );
}
