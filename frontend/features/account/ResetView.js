"use client";

import { useState, useSyncExternalStore } from "react";

import { Button, ButtonLink } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/States";
import { useAction } from "@/features/admin/ui";
import { staffApi } from "@/lib/staff-api";

import { Field, Problem, values } from "./fields";
import { useSession } from "./session";

const subscribe = (notify) => {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
};

export function ResetView() {
  const session = useSession();
  // The link's details travel after "#", which is never sent to a server.
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => "");
  const link = new URLSearchParams(hash.slice(1));
  const action = useAction();
  // Tied to the link it was said for: opening another link shows its form.
  const [outcome, setOutcome] = useState({ hash: "", text: "" });
  const finished = outcome.hash === hash ? outcome.text : "";
  const setFinished = (text) => setOutcome({ hash, text });
  const fields = action.error?.details ?? {};
  const choosing = Boolean(link.get("uid") && link.get("token"));

  if (session === undefined) return <Skeleton className="shell mt-6 h-64 rounded-xl" />;

  function submit(event) {
    event.preventDefault();
    const body = values(event);
    action.run(async () => {
      if (choosing) {
        await staffApi("/auth/password-reset/confirm/", { method: "POST", body: { ...body, uid: link.get("uid"), token: link.get("token") } });
        setFinished("Your password has been changed. You can sign in now.");
      } else {
        await staffApi("/auth/password-reset/", { method: "POST", body });
        setFinished("If there is an account for that address, a reset link is on its way. It works for one hour.");
      }
    }, "");
  }

  return (
    <div className="shell max-w-sm py-10">
      <h1 className="mb-5 text-2xl font-semibold">{choosing ? "Choose a new password" : "Reset your password"}</h1>
      {finished ? (
        <p role="status" className="mb-4">{finished}</p>
      ) : !choosing && !session.password_reset ? (
        <p className="mb-4">Password reset is not available yet. Please contact the store.</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {choosing ? (
            <Field label="New password" name="password" type="password" required maxLength={128} autoComplete="new-password" error={fields.password} />
          ) : (
            <Field label="Email" name="email" type="email" required autoComplete="username" error={fields.email} />
          )}
          <Problem error={action.error} />
          <Button type="submit" disabled={action.busy} className="w-full disabled:opacity-50">
            {choosing ? "Save new password" : "Send the link"}
          </Button>
        </form>
      )}
      <ButtonLink href="/account" variant="outline" className="mt-4 w-full">
        Back to sign in
      </ButtonLink>
    </div>
  );
}
