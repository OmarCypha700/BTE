"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Button, ButtonLink } from "@/components/ui/Button";
import { CheckoutSkeleton } from "@/components/ui/Skeletons";
import { EmptyState } from "@/components/ui/States";
import { useSession } from "@/features/account/session";
import { formatGHS } from "@/lib/money.mjs";
import { shopApi } from "@/lib/shop-api";
import { staffApi } from "@/lib/staff-api";

import { problemText, Totals } from "./lines";
import { saveCart, useCart } from "./store";
import { useQuote } from "./useQuote";

const input = "mt-1 min-h-11 w-full rounded-md border border-field bg-white px-3 text-base";

function Field({ label, name, error, className = "", children, ...props }) {
  return (
    <label className={`block text-sm font-medium ${className}`}>
      {label}
      {children ?? <input name={name} aria-invalid={error ? true : undefined} className={input} {...props} />}
      {error && <span className="mt-1 block text-red-700">{[error].flat().join(" ")}</span>}
    </label>
  );
}

function Notice({ title, text, href, action }) {
  return (
    <div className="shell py-10">
      <EmptyState title={title} action={<ButtonLink href={href}>{action}</ButtonLink>}>
        <p>{text}</p>
      </EmptyState>
    </div>
  );
}

export function CheckoutView() {
  const router = useRouter();
  const items = useCart();
  const [options, setOptions] = useState({ data: null, error: null });
  const [chosen, setChosen] = useState("");
  // null means "not chosen yet", so a saved address can supply it.
  const [pickedRegion, setRegion] = useState(null);
  const session = useSession();
  // null while a signed-in customer's addresses are still loading.
  const [loaded, setAddresses] = useState(null);
  const [addressId, setAddressId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [placed, setPlaced] = useState(false);
  // The same details sent again (after a lost connection, say) reuse the same key,
  // so one order is made. Changed details get a new one.
  const attempt = useRef({ body: "", key: "" });

  // Next keeps a page's state after you leave it. Without this reset, a second
  // checkout in the same tab would still say the order was being opened.
  useEffect(
    () => () => {
      setPlaced(false);
      setBusy(false);
      setError(null);
    },
    [],
  );

  useEffect(() => {
    shopApi("/delivery/options/").then(
      (data) => setOptions({ data, error: null }),
      (problem) => setOptions({ data: null, error: problem }),
    );
  }, []);

  const user = session?.user;
  useEffect(() => {
    // A failure only means the customer types the address.
    if (user) staffApi("/account/addresses/").then(setAddresses, () => setAddresses([]));
  }, [user]);
  const addresses = loaded ?? [];

  // The default address is listed first. "" means a new one.
  const saved = addressId === "" ? null : (addresses.find((item) => item.id === addressId) ?? addresses[0]);
  const region = pickedRegion ?? saved?.region ?? "";

  const methods = options.data?.methods ?? [];
  const method = methods.find((item) => item.id === chosen) ?? methods[0];
  const needsAddress = method?.kind === "delivery";
  const { quote, error: quoteError, current, refresh } = useQuote(items, method?.id, needsAddress ? region : "");

  if (placed) return <p role="status" className="shell py-10">Order placed. Opening it…</p>;
  if (items === null || session === undefined || (user && loaded === null) || (!options.data && !options.error)) return <CheckoutSkeleton />;
  if (items.length === 0) {
    return <Notice title="Your cart is empty" text="Add something before checking out." href="/shop" action="Continue shopping" />;
  }
  if (options.error) {
    return <Notice title="We could not load checkout" text={options.error.message} href="/cart" action="Back to cart" />;
  }
  if (!method) {
    return <Notice title="Checkout is not open yet" text="Ordering is not available at the moment. Your cart is saved." href="/cart" action="Back to cart" />;
  }

  const problems = quote?.lines.filter((line) => line.problem) ?? [];
  const uncovered = needsAddress && region && quote?.delivery_problem === "region_not_covered";
  const needsRegion = needsAddress && !region;
  const ready = current && quote?.quote_id && !problems.length && !needsRegion;
  // With only the region missing the button stays usable: pressing it takes the
  // customer to the field, which is required.
  const blocked = busy || problems.length > 0 || (!needsRegion && !ready);
  const hint = needsRegion
    ? "Choose your region to see the delivery fee and total."
    : !current
      ? "Updating your total…"
      : "";
  const fields = error?.details ?? {};
  const addressErrors = typeof fields.address === "object" ? fields.address : {};

  async function submit(event) {
    event.preventDefault();
    if (!ready) return;
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const body = {
      items,
      full_name: form.full_name,
      email: form.email,
      phone: form.phone,
      notes: form.notes,
      delivery_method_id: method.id,
      address: needsAddress
        ? { address_line: form.address_line, area: form.area, city: form.city, region, directions: form.directions }
        : null,
      quote_id: quote.quote_id,
    };
    const signature = JSON.stringify(body);
    if (attempt.current.body !== signature) attempt.current = { body: signature, key: crypto.randomUUID() };
    setBusy(true);
    setError(null);
    try {
      const headers = { "Idempotency-Key": attempt.current.key };
      // Guests send no cookie. A signed-in customer's order is linked to the account.
      const result = user
        ? await staffApi("/checkout/", { method: "POST", body, headers })
        : await shopApi("/checkout/", { body, headers });
      // Only after success: a retry after a failure must reuse the key.
      attempt.current = { body: "", key: "" };
      setPlaced(true);
      saveCart([]);
      router.push(`/order/${result.order.reference}#t=${result.access_token}`);
    } catch (problem) {
      setError(problem);
      if (problem.status === 409) refresh();
      setBusy(false);
    }
  }

  return (
    <div className="shell py-6">
      <h1 className="mb-5 text-2xl font-semibold sm:text-3xl">Checkout</h1>
      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="space-y-6">
          {addresses.length > 0 && (
            <Field label="Saved address">
              <select
                value={saved?.id ?? ""}
                onChange={(event) => {
                  setAddressId(event.target.value);
                  setRegion(null);
                }}
                className={input}
              >
                {addresses.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label || item.full_name}: {item.address_line}, {item.city}
                  </option>
                ))}
                <option value="">Use different details</option>
              </select>
            </Field>
          )}
          {/* A new key refills the fields when another saved address is picked. */}
          <fieldset key={`who-${saved?.id ?? "new"}`} className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-lg font-semibold">Your details</legend>
            <Field label="Full name" name="full_name" defaultValue={saved?.full_name ?? user?.full_name} required minLength={2} maxLength={120} autoComplete="name" error={fields.full_name} />
            <Field label="Phone number" name="phone" type="tel" defaultValue={saved?.phone ?? user?.phone} required maxLength={20} autoComplete="tel" placeholder="024 123 4567" error={fields.phone} />
            <Field label="Email" name="email" type="email" defaultValue={user?.email} required autoComplete="email" error={fields.email} className="sm:col-span-2" />
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="mb-3 text-lg font-semibold">How to receive it</legend>
            {methods.map((item) => (
              <label key={item.id} className="flex cursor-pointer items-start gap-3 rounded-md border border-line p-3 has-checked:border-brand has-checked:bg-blue-50">
                <input type="radio" name="method" className="mt-1" checked={item.id === method.id} onChange={() => setChosen(item.id)} />
                <span className="flex-1">
                  <span className="font-semibold">{item.name}</span>
                  {item.is_demo && <span className="ml-2 text-xs font-semibold text-amber-800">Sample</span>}
                  {item.description && <span className="block text-sm text-muted">{item.description}</span>}
                </span>
                <span className="font-semibold tabular-nums">{formatGHS(item.fee)}</span>
              </label>
            ))}
          </fieldset>

          {needsAddress && (
            <fieldset key={`where-${saved?.id ?? "new"}`} className="grid gap-4 sm:grid-cols-2">
              <legend className="mb-3 text-lg font-semibold">Delivery address</legend>
              <Field label="House number and street" name="address_line" defaultValue={saved?.address_line} required maxLength={200} autoComplete="street-address" error={addressErrors.address_line} className="sm:col-span-2" />
              <Field label="Area or locality" name="area" defaultValue={saved?.area} required maxLength={80} error={addressErrors.area} />
              <Field label="Town or city" name="city" defaultValue={saved?.city} required maxLength={80} autoComplete="address-level2" error={addressErrors.city} />
              <Field label="Region" error={addressErrors.region}>
                <select name="region" required value={region} onChange={(event) => setRegion(event.target.value)} autoComplete="address-level1" className={input}>
                  <option value="">Choose…</option>
                  {options.data.regions.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Directions or landmark (optional)" name="directions" defaultValue={saved?.directions} maxLength={300} />
            </fieldset>
          )}
          <Field label="Order notes (optional)">
            <textarea name="notes" rows={3} maxLength={500} className={`${input} py-2`} />
          </Field>
        </div>

        <aside aria-label="Order summary" className="space-y-4 rounded-xl bg-soft p-4">
          <h2 className="text-lg font-semibold">Your order</h2>
          {quote && (
            <>
              <ul className="space-y-2 text-sm">
                {quote.lines.map((line) => (
                  <li key={line.variant_id}>
                    <div className="flex justify-between gap-3">
                      <span className="min-w-0 break-words">
                        {line.quantity} × {line.name ?? "Unavailable item"} <span className="text-muted">{line.label}</span>
                      </span>
                      {line.line_total && <span className="tabular-nums">{formatGHS(line.line_total)}</span>}
                    </div>
                    {line.problem && <p className="font-semibold text-red-700">{problemText(line)}</p>}
                  </li>
                ))}
              </ul>
              <Totals subtotal={quote.subtotal} fee={needsRegion ? null : quote.delivery_fee} total={needsRegion ? null : quote.grand_total} pending={region ? "Not available" : "Choose your region"} />
            </>
          )}
          <p className="text-sm">
            {options.data.online_payment
              ? "You pay on the next page. Placing an order holds your items for a short time while you do."
              : "Online payment is not available yet. Placing an order holds your items for a short time; it does not charge you."}
          </p>
          <div aria-live="assertive" className="text-sm font-semibold text-red-700">
            {uncovered && <p>This option does not cover your region.</p>}
            {(error ?? quoteError) && <p>{(error ?? quoteError).message}</p>}
            {problems.length > 0 && <p>Change your cart to continue.</p>}
          </div>
          <p id="order-hint" role="status" className="text-sm font-semibold empty:hidden">
            {hint}
          </p>
          <Button type="submit" aria-describedby="order-hint" disabled={blocked} className="w-full">
            {busy ? "Placing order…" : "Place order"}
          </Button>
          <ButtonLink href="/cart" variant="outline" className="w-full">
            Back to cart
          </ButtonLink>
        </aside>
      </form>
    </div>
  );
}
