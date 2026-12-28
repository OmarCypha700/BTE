"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/Button";
import { AdminSkeleton } from "@/components/ui/Skeletons";
import { staffApi } from "@/lib/staff-api";

import { AdminNav } from "./AdminNav";
import { ErrorBox, Field, input, useAction, StaffContext } from "./ui";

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

  if (user === undefined) {
    return <AdminSkeleton path={pathname} />;
  }
  // Signing in happens in place, so there is no redirect target to tamper with.
  if (user === null) return <SignIn onSignedIn={setUser} />;

  return (
    <div className="flex-1 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <AdminNav user={user} onSignOut={signOut} />
      <main className="mx-auto w-full max-w-6xl min-w-0 px-4 py-6 lg:px-8">
        <StaffContext value={user}>{children}</StaffContext>
      </main>
    </div>
  );
}
