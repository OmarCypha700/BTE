import { getStoreSettings } from "@/lib/settings";
import { whatsappUrl } from "@/lib/settings-shape.mjs";

export async function ContactDetails() {
  const settings = await getStoreSettings();
  const chat = whatsappUrl(settings.whatsapp_number);
  const rows = [
    ["Phone", settings.phone, `tel:${settings.phone.replace(/\s/g, "")}`],
    ["WhatsApp", settings.whatsapp_number, chat],
    ["Email", settings.email, `mailto:${settings.email}`],
    ["Address", settings.address, ""],
  ].filter(([, value]) => value);

  if (rows.length === 0) return <p className="rounded-xl bg-soft p-6">Contact details have not been published yet.</p>;
  return (
    <>
      <dl className="divide-y divide-line border-y border-line">
        {rows.map(([label, value, href]) => (
          <div key={label} className="grid grid-cols-[7rem_1fr] items-center gap-3 py-2">
            <dt className="text-muted">{label}</dt>
            <dd className="min-w-0 break-words">
              {href ? (
                <a href={href} className="inline-flex min-h-11 items-center font-semibold text-brand underline">
                  {value}
                </a>
              ) : (
                value
              )}
            </dd>
          </div>
        ))}
      </dl>
      {chat && (
        <a href={chat} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex min-h-11 items-center rounded-md bg-brand px-5 text-sm font-semibold text-white hover:bg-brand-dark">
          Chat on WhatsApp<span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
    </>
  );
}
