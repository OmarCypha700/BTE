"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { useAction } from "@/features/admin/ui";
import { staffApi } from "@/lib/staff-api";

import { Field, Problem, values } from "./fields";
import { reload } from "./session";

export function SignedOut() {
  const [creating, setCreating] = useState(false);
  const action = useAction();
  const fields = action.error?.details ?? {};

  function submit(event) {
    event.preventDefault();
    const body = values(event);
    action.run(async () => {
      await staffApi(creating ? "/auth/register/" : "/auth/login/", { method: "POST", body });
      reload();
    }, "");
  }

  return (
    <div className="shell max-w-sm py-10">
      <h1 className="mb-5 text-2xl font-semibold">{creating ? "Create an account" : "Sign in"}</h1>
      <form key={String(creating)} onSubmit={submit} className="space-y-4">
        {creating && <Field label="Full name" name="full_name" required minLength={2} maxLength={120} autoComplete="name" error={fields.full_name} />}
        <Field label="Email" name="email" type="email" required autoComplete="username" error={fields.email} />
        <Field label="Password" name="password" type="password" required maxLength={128} autoComplete={creating ? "new-password" : "current-password"} error={fields.password} />
        {creating && <p className="text-sm text-muted">At least 8 characters, not a common password and not only numbers.</p>}
        <Problem error={action.error} />
        <Button type="submit" disabled={action.busy} className="w-full disabled:opacity-50">
          {action.busy ? "Please wait…" : creating ? "Create account" : "Sign in"}
        </Button>
      </form>
      <div className="mt-4 flex flex-wrap justify-between gap-3 text-sm">
        <button type="button" className="min-h-11 font-semibold text-brand underline" onClick={() => setCreating(!creating)}>
          {creating ? "I already have an account" : "Create an account"}
        </button>
        <Link href="/account/reset" className="inline-flex min-h-11 items-center underline">
          Forgot your password?
        </Link>
      </div>
      <p className="mt-4 text-sm text-muted">You do not need an account to order.</p>
    </div>
  );
}
