"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Next.js leaves focus alone when the page changes, so the next Tab would carry on from
 * wherever the old link was. This moves focus to the new page's <main>.
 */
export function RouteFocus() {
  const pathname = usePathname();
  const previous = useRef(pathname);

  useEffect(() => {
    if (previous.current === pathname) return; // The first load keeps the browser's own focus.
    previous.current = pathname;

    // Previous pages stay in the document, hidden.
    const main = [...document.querySelectorAll("main")].find((element) => element.checkVisibility());
    if (!main) return;
    // A link to a section of the page: let the browser go there instead.
    const anchor = window.location.hash.slice(1);
    if (anchor && document.getElementById(anchor)) return;
    // The new page already put focus somewhere inside itself.
    const active = document.activeElement;
    if (active !== main && main.contains(active) && active.checkVisibility()) return;

    // Focusable only while focused, so a later click does not reset the Tab position.
    main.tabIndex = -1;
    main.addEventListener("blur", () => main.removeAttribute("tabindex"), { once: true });
    main.focus({ preventScroll: true });
  }, [pathname]);

  return null;
}
