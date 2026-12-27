"use client";

import Link from "next/link";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { AccountSkeleton, RowsSkeleton } from "@/components/ui/Skeletons";
import { Pager, useAction, useApi } from "@/features/admin/ui";
import { formatGHS } from "@/lib/money.mjs";
import { formatWhen, orderStatus, paymentStatus } from "@/lib/order-status.mjs";
import { staffApi } from "@/lib/staff-api";

import { Addresses } from "./Addresses";
import { Field, Problem, values } from "./fields";
import { reload, useSession } from "./session";
import { SignedOut } from "./SignedOut";

function Orders() {
  const [page, setPage] = useState(1);
  const { data, error } = useApi(`/account/orders/?page=${page}`);
  return (
    <section aria-labelledby="orders">
      <h2 id="orders" className="mb-3 text-lg font-semibold">
        Your orders
      </h2>
      <Problem error={error} />
      {!data && !error && <RowsSkeleton />}
      {data?.results.length === 0 && <p className="text-muted">Orders you place while signed in appear here.</p>}
      <ul className="divide-y divide-line">
        {data?.results.map((order) => (
          <li key={order.reference} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <Link href={`/order/${order.reference}#t=${order.access_token}`} className="inline-flex min-h-11 items-center font-semibold text-brand underline">
              {order.reference}
            </Link>
            <span className="text-muted">{formatWhen(order.created_at)}</span>
            <span>
              {orderStatus[order.status]} · {paymentStatus[order.payment_status]}
            </span>
            <span className="font-semibold tabular-nums">{formatGHS(order.grand_total)}</span>
          </li>
        ))}
      </ul>
      <Pager data={data} page={page} setPage={setPage} />
    </section>
  );
}

function ProfileForm({ user }) {
  const action = useAction();
  const fields = action.error?.details ?? {};
  function submit(event) {
    event.preventDefault();
    const body = values(event);
    action.run(() => staffApi("/account/profile/", { method: "PATCH", body }));
  }
  return (
    <section aria-labelledby="profile">
      <h2 id="profile" className="mb-3 text-lg font-semibold">
        Your details
      </h2>
      <form onSubmit={submit} className="space-y-3">
        <p className="text-sm break-words text-muted">Email: {user.email}</p>
        <Field label="Full name" name="full_name" defaultValue={user.full_name} required minLength={2} maxLength={120} autoComplete="name" error={fields.full_name} />
        <Field label="Phone number" name="phone" type="tel" defaultValue={user.phone} maxLength={20} autoComplete="tel" error={fields.phone} />
        <Button type="submit" disabled={action.busy}>
          Save details
        </Button>
        <Problem error={action.error} />
        <p role="status" className="text-sm font-semibold text-green-800">{action.done}</p>
      </form>
    </section>
  );
}

function PasswordForm() {
  const action = useAction();
  const fields = action.error?.details ?? {};
  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = values(event);
    action.run(async () => {
      await staffApi("/auth/password/", { method: "POST", body });
      form.reset();
    }, "Password changed. Other devices have been signed out.");
  }
  return (
    <section aria-labelledby="password">
      <h2 id="password" className="mb-3 text-lg font-semibold">
        Change password
      </h2>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Current password" name="current_password" type="password" required autoComplete="current-password" error={fields.current_password} />
        <Field label="New password" name="password" type="password" required maxLength={128} autoComplete="new-password" error={fields.password} />
        <Button type="submit" disabled={action.busy}>
          Change password
        </Button>
        <Problem error={action.error} />
        <p role="status" className="text-sm font-semibold text-green-800">{action.done}</p>
      </form>
    </section>
  );
}

export function AccountView() {
  const session = useSession();
  const action = useAction();
  if (session === undefined) return <AccountSkeleton />;
  const { user } = session;
  if (!user) return <SignedOut />;

  const signOut = () =>
    action.run(async () => {
      await staffApi("/auth/logout/", { method: "POST" });
      reload();
    }, "");

  return (
    <div className="shell max-w-3xl space-y-10 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold break-words sm:text-3xl">Hello, {user.full_name || user.email}</h1>
        <Button variant="outline" onClick={signOut} disabled={action.busy}>
          Sign out
        </Button>
        <Problem error={action.error} />
      </div>
      <Orders />
      <Addresses />
      <div className="grid gap-10 md:grid-cols-2">
        <ProfileForm user={user} />
        <PasswordForm />
      </div>
    </div>
  );
}
