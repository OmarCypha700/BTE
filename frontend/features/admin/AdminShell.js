"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { staffApi } from "@/lib/staff-api";

import { ErrorBox, Field, input, useAction } from "./ui";

const links = [
  ["/admin/overview", "Overview"],
  ["/admin/orders", "Orders"],
  ["/admin/products", "Products"],
  ["/admin/inventory", "Inventory"],
  ["/admin/catalogue", "Categories and brands"],
  ["/admin/delivery", "Delivery"],
  ["/admin/content", "Content"],
  ["/admin/reports", "Reports"],
];

function SignIn({ onSignedIn }) {
  const action = useAction();
  function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    action.run(async () => {
      const user = await staffApi("/auth/login/", { method: "POST", body: Object.fromEntries(form) });
      if (!user.is_staff) {
        await staffApi("/auth/logout/", { method: "POST" });
        throw new Error("This account does not have staff access.");
      }
      onSignedIn(user);
    }, "");
  }
  return (
    <main className="mx-auto w-full max-w-sm px-4 py-16">
      <h1 className="mb-6 text-2xl font-semibold">Staff sign in</h1>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email">
          <input name="email" type="email" required autoComplete="username" className={input} />
        </Field>
        <Field label="Password">
          <input name="password" type="password" required autoComplete="current-password" className={input} />
        </Field>
        <ErrorBox error={action.error} />
        <Button type="submit" disabled={action.busy} className="w-full">
          {action.busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </main>
  );
}

export function AdminShell({ children }) {
  const pathname = usePathname();
  const [user, setUser] = useState(undefined);

  useEffect(() => {
    staffApi("/auth/me/").then(
      (profile) => setUser(profile.is_staff ? profile : null),
      () => setUser(null),
    );
  }, []);

  async function signOut() {
    await staffApi("/auth/logout/", { method: "POST" }).catch(() => {});
    setUser(null);
  }

  if (user === undefined) return <p className="p-8" role="status">Loading…</p>;
  // Signing in happens in place, so there is no redirect target to tamper with.
  if (user === null) return <SignIn onSignedIn={setUser} />;

  return (
    <>
      <header className="border-b border-line bg-soft">
        <div className="shell flex flex-wrap items-center gap-x-5 py-2">
          <p className="font-bold">Store admin</p>
          <nav aria-label="Admin" className="flex flex-wrap gap-x-4">
            {links.map(([href, label]) => (
              <Link key={href} href={href} aria-current={pathname.startsWith(href) ? "page" : undefined} className="inline-flex min-h-11 items-center text-sm font-semibold aria-[current=page]:text-brand">
                {label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <Link href="/" className="inline-flex min-h-11 items-center underline">
              View store
            </Link>
            <span className="hidden text-muted md:inline">{user.email}</span>
            <Button variant="outline" onClick={signOut}>
              Sign out
            </Button>
          </div>
        </div>
      </header>
      <main className="shell flex-1 py-6">{children}</main>
    </>
  );
}
