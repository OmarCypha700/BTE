"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { OrderDetailSkeleton } from "@/components/ui/Skeletons";
import { formatGHS } from "@/lib/money.mjs";
import { formatWhen, orderStatus, paymentStatus } from "@/lib/order-status.mjs";
import { staffApi } from "@/lib/staff-api";

import { ErrorBox, Field, input, Status, useAction, useApi } from "./ui";

const box = "rounded-xl border border-line p-4";
const attempt = {
  pending: "Started",
  abandoned: "Not completed",
  failed: "Failed",
  success: "Received",
  mismatch: "Does not match",
};

export function OrderDetail({ id }) {
  const { data: order, error, reload } = useApi(`/admin/orders/${id}/`);
  const action = useAction();
  const [note, setNote] = useState("");

  if (error) return <ErrorBox error={error} />;
  if (!order) return <OrderDetailSkeleton />;

  const move = (to) => {
    if (to === "cancelled" && !window.confirm("Cancel this order?")) return;
    action.run(async () => {
      await staffApi(`/admin/orders/${id}/transition/`, { method: "POST", body: { to, note } });
      setNote("");
      reload();
    }, "Order updated.");
  };
  const address = order.address;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold break-words">Order {order.reference}</h1>
      <p>
        <strong>{orderStatus[order.status]}</strong> · {paymentStatus[order.payment_status]} · placed {formatWhen(order.created_at)}
      </p>
      {order.needs_refund && (
        <p role="alert" className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm font-semibold">
          A refund is owed. See the payments below.
        </p>
      )}
      <div className={`${box} space-y-3`}>
        {order.allowed_statuses.length > 0 ? (
          <>
            <Field label="Note (required to cancel)">
              <input value={note} onChange={(event) => setNote(event.target.value)} maxLength={200} className={input} />
            </Field>
            <div className="flex flex-wrap gap-3">
              {order.allowed_statuses.map((to) => (
                <Button key={to} variant={to === "cancelled" ? "outline" : "primary"} disabled={action.busy} onClick={() => move(to)}>
                  {to === "cancelled" ? "Cancel order" : `Mark as ${orderStatus[to].toLowerCase()}`}
                </Button>
              ))}
            </div>
          </>
        ) : (
          <p className="text-sm text-muted">No further changes are available to you for this order.</p>
        )}
        <Status action={action} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <section aria-label="Customer" className={`${box} text-sm break-words`}>
          <h2 className="mb-2 text-lg font-semibold">Customer</h2>
          <p>{order.customer_name}</p>
          <p>
            <a href={`tel:${order.phone}`} className="underline">
              {order.phone}
            </a>
          </p>
          <p>{order.email}</p>
          <p className="mt-2 font-semibold">{order.delivery_name}</p>
          {address && (
            <p>{[address.address_line, address.area, address.city, address.region, address.directions].filter(Boolean).join(", ")}</p>
          )}
          {order.notes && <p className="mt-2 text-muted">Note: {order.notes}</p>}
        </section>
        <section aria-label="Items" className={`${box} text-sm`}>
          <h2 className="mb-2 text-lg font-semibold">Items</h2>
          <ul className="space-y-2">
            {order.items.map((item) => (
              <li key={item.sku} className="flex justify-between gap-3">
                <span className="min-w-0 break-words">
                  {item.quantity} × {item.product_name} <span className="text-muted">{item.variant_label} · {item.sku}</span>
                </span>
                <span className="tabular-nums">{formatGHS(item.line_total)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 border-t border-line pt-2 tabular-nums">Delivery {formatGHS(order.delivery_fee)}</p>
          <p className="font-bold tabular-nums">Total {formatGHS(order.grand_total)}</p>
        </section>
      </div>
      {order.payments.length > 0 && (
        <section aria-label="Payments" className={`${box} text-sm`}>
          <h2 className="mb-2 text-lg font-semibold">Payments</h2>
          <ul className="space-y-2">
            {order.payments.map((payment) => (
              <li key={payment.reference} className="break-words">
                {formatWhen(payment.created_at)}: <strong>{attempt[payment.status]}</strong> · {formatGHS(payment.amount)}
                {payment.channel && ` · ${payment.channel.replaceAll("_", " ")}`} ·{" "}
                <span className="text-muted">{payment.reference}</span>
                {payment.note && <span className={`block ${payment.issue ? "font-semibold text-red-700" : "text-muted"}`}>{payment.note}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-label="History" className={`${box} text-sm`}>
        <h2 className="mb-2 text-lg font-semibold">History</h2>
        <ol className="space-y-1">
          {order.events.map((event) => (
            <li key={event.created_at + event.to_status}>
              {formatWhen(event.created_at)}: <strong>{orderStatus[event.to_status]}</strong>
              {event.actor && ` by ${event.actor}`}
              {event.note && ` — ${event.note}`}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
