"use client";

import { useEffect, useState } from "react";

import { staffApi } from "@/lib/staff-api";

/** undefined while loading; then { user: profile or null, password_reset }. */
export function useSession() {
  const [session, setSession] = useState(undefined);
  useEffect(() => {
    staffApi("/auth/session/").then(setSession, (error) => setSession({ user: null, error }));
  }, []);
  return session;
}

/**
 * A full page load after sign-in or sign-out. Next keeps earlier pages in memory,
 * and one person's details must not be there for the next.
 */
export function reload(path = "/account") {
  for (const key of Object.keys(sessionStorage)) {
    if (key.startsWith("order-access.")) sessionStorage.removeItem(key);
  }
  window.location.assign(path);
}
