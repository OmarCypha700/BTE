"use client";

import { useEffect, useState } from "react";

import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState, Skeleton } from "@/components/ui/States";
import { formatGHS } from "@/lib/money.mjs";
import { formatWhen, orderStatus, paymentStatus } from "@/lib/order-status.mjs";
import { shopApi } from "@/lib/shop-api";

import { Totals } from "./lines";

// Waits between checks after Paystack sends the customer back, in milliseconds.
const CHECKS = [0, 3000, 5000, 8000];

/** The token comes from the link. It is kept for this tab only, to survive the trip to Paystack. */
function accessToken(reference) {
  const key = `order-access.${reference}`;
  const fromLink = new URLSearchParams(window.location.hash.slice(1)).get("t");
  if (fromLink) sessionStorage.setItem(key, fromLink);
  return fromLink ?? sessionStorage.getItem(key) ?? "";
}

export function OrderView({ reference }) {
  const [state, setState] = useState({ order: null, error: null });
  const [confirming, setConfirming] = useState(false);
  const [paying, setPaying] = useState(false);
  const [notice, setNotice] = useState("");

  const path = `/orders/${encodeURIComponent(reference)}`;
  const send = (suffix, options = {}) =>
    shopApi(`${path}${suffix}`, { ...options, headers: { "X-Order-Token": accessToken(reference) } });

  useEffect(() => {
    let stopped = false;
    let timer;
    const headers = { "X-Order-Token": accessToken(reference) };
    // Paystack adds these on the way back. They only tell us to ask the server.
    const query = new URLSearchParams(window.location.search);
    const returned = query.has("reference") || query.has("trxref");

    function check(attempt) {
      setConfirming(true);
      timer = setTimeout(async () => {
        const result = await shopApi(`${path}/check-payment/`, { body: {}, headers }).catch(() => null);
        if (stopped) return;
        if (result) setState({ order: result.order, error: null });
        const settled = result && result.order.payment_status !== "pending";
        if (settled || attempt + 1 === CHECKS.length) setConfirming(false);
        else check(attempt + 1);
      }, CHECKS[attempt]);
    }

    shopApi(`${path}/`, { headers }).then(
      (order) => {
        if (stopped) return;
        setState({ order, error: null });
        if (!returned) return;
        // Put the private link back in the address bar so it can be kept.
        window.history.replaceState(null, "", `${window.location.pathname}#t=${headers["X-Order-Token"]}`);
        if (order.payment_status === "pending") check(0);
      },
      (error) => !stopped && setState({ order: null, error }),
    );
    // Coming "back" from Paystack can restore the page with the button still busy.
    const restore = () => setPaying(false);
    window.addEventListener("pageshow", restore);
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener("pageshow", restore);
      setConfirming(false);
      setPaying(false);
      setNotice("");
    };
  }, [reference, path]);

  async function pay() {
    setPaying(true);
    setNotice("");
    try {
      const { authorization_url: url } = await send("/pay/", { body: {} });
      window.location.assign(url);
    } catch (problem) {
      setNotice(problem.message);
      setPaying(false);
    }
  }

  async function checkNow() {
    setConfirming(true);
    setNotice("");
    try {
      const { order, checked } = await send("/check-payment/", { body: {} });
      setState({ order, error: null });
      if (!checked) setNotice("We could not reach the payment service. Please try again shortly.");
      else if (order.payment_status === "pending") setNotice("No completed payment was found yet.");
    } catch (problem) {
      setNotice(problem.message);
    }
    setConfirming(false);
  }

  const { order, error } = state;
  if (error) {
    return (
      <div className="shell py-10">
        <EmptyState title="We could not show this order" action={<ButtonLink href="/">Go to the homepage</ButtonLink>}>
          <p>{error.status === 404 ? "Use the full link you were given when you placed the order. A payment you made is still recorded." : error.message}</p>
        </EmptyState>
      </div>
    );
  }
  if (!order) return <Skeleton className="shell mt-6 h-96 rounded-xl" />;

  const waiting = order.status === "pending_payment";
  const paid = order.payment_status === "paid";
  return (
    <div className="shell max-w-3xl py-8">
      <h1 className="text-2xl font-semibold sm:text-3xl">Order {order.reference}</h1>
      <p className="mt-1 text-muted">Placed {formatWhen(order.created_at)}</p>
      <dl className="mt-4 grid gap-3 rounded-xl bg-soft p-4 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-muted">Order status</dt>
          <dd className="font-semibold">{orderStatus[order.status]}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted">Payment</dt>
          <dd className="font-semibold">{paymentStatus[order.payment_status]}</dd>
        </div>
      </dl>
      {waiting && !paid && (
        <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm">
          <p>
            <strong>This order is not paid.</strong> {!order.can_pay && "Online payment is not available. "}
            Your items are held until {formatWhen(order.reservation_expires_at)}, after which the order is cancelled.
          </p>
          {order.can_pay && (
            <div className="mt-3 flex flex-wrap gap-3">
              <Button onClick={pay} disabled={paying || confirming} className="disabled:opacity-50">
                {paying ? "Opening Paystack…" : `Pay ${formatGHS(order.grand_total)}`}
              </Button>
              <Button variant="outline" onClick={checkNow} disabled={paying || confirming} className="disabled:opacity-50">
                I have paid, check again
              </Button>
            </div>
          )}
        </div>
      )}
      <div role="status" className="mt-3 text-sm font-semibold">
        {confirming ? "Confirming your payment…" : notice}
      </div>
      {paid && order.status !== "cancelled" && (
        <p className="mt-1 rounded-xl border border-green-300 bg-green-50 p-4 text-sm">
          <strong>Payment received.</strong> Thank you.
        </p>
      )}
      {order.status === "cancelled" && (
        <p className="mt-1 rounded-xl bg-soft p-4 text-sm">
          This order was cancelled and will not be delivered.
          {paid && " Your payment was received, so a refund is due to you. Please contact the store."}
        </p>
      )}
      <p className="mt-3 text-sm text-muted">Keep this page’s full address to check the order again.</p>

      <h2 className="mt-8 mb-2 text-lg font-semibold">Items</h2>
      <ul className="divide-y divide-line border-y border-line text-sm">
        {order.items.map((item) => (
          <li key={item.sku} className="flex justify-between gap-4 py-3">
            <span className="min-w-0 break-words">
              {item.quantity} × {item.product_name} <span className="text-muted">{item.variant_label}</span>
              {item.is_demo && <span className="ml-2 text-xs font-semibold text-amber-800">Sample</span>}
            </span>
            <span className="tabular-nums">{formatGHS(item.line_total)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 ml-auto max-w-xs">
        <Totals subtotal={order.subtotal} fee={order.delivery_fee} total={order.grand_total} />
      </div>

      <h2 className="mt-8 mb-2 text-lg font-semibold">{order.delivery_name}</h2>
      <p className="text-sm break-words">
        {order.customer_name} · {order.phone} · {order.email}
      </p>
      {order.address && (
        <p className="text-sm break-words text-muted">
          {[order.address.address_line, order.address.area, order.address.city, order.address.region, order.address.directions]
            .filter(Boolean)
            .join(", ")}
        </p>
      )}
    </div>
  );
}
