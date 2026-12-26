import { BadgeCheck, Lock, ShieldCheck, Truck } from "lucide-react";

import { getStoreSettings, showPending } from "@/lib/settings";

const claims = [
  { key: "genuine_products", label: "Genuine products", Icon: BadgeCheck },
  { key: "warranty_support", label: "Warranty support", Icon: ShieldCheck },
  { key: "delivery_options", label: "Delivery options", Icon: Truck },
  { key: "secure_checkout", label: "Secure checkout", Icon: Lock },
];

export async function TrustStrip() {
  const { approved_claims: approved } = await getStoreSettings();
  const visible = claims.filter((claim) => showPending || approved.includes(claim.key));
  if (visible.length === 0) return null;

  return (
    <ul className="shell mt-3 flex flex-wrap justify-center gap-x-10 gap-y-3 py-2 lg:justify-between lg:px-20">
      {visible.map(({ key, label, Icon }) => (
        <li key={key} className="flex items-center gap-2 text-xs font-medium">
          <Icon aria-hidden="true" className="size-5 shrink-0 text-brand" />
          <span>
            {label}
            {!approved.includes(key) && <span className="block text-[11px] text-amber-800">Pending owner approval</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}
