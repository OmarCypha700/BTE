export const orderStatus = {
  pending_payment: "Awaiting payment",
  confirmed: "Confirmed",
  processing: "Processing",
  ready_for_pickup: "Ready for collection",
  dispatched: "Dispatched",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const paymentStatus = { pending: "Not paid", paid: "Paid", failed: "Failed", refunded: "Refunded" };

export function formatWhen(iso) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Accra",
  }).format(new Date(iso));
}

/** A calendar day such as "2026-12-26". Ghana is on GMT, so no shift applies. */
export function formatDay(day) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Africa/Accra" }).format(new Date(day));
}
