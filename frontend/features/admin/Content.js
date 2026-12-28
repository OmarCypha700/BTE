"use client";

import Image from "next/image";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/Button";
import { FormDialog } from "@/components/ui/FormDialog";
import { FormsSkeleton, RowsSkeleton } from "@/components/ui/Skeletons";
import { staffApi } from "@/lib/staff-api";

import { ErrorBox, Field, input, Notice, Status, useAction, useApi, useDialog } from "./ui";

const box = "space-y-3 rounded-xl border border-line p-4";
const values = (event) => Object.fromEntries(new FormData(event.currentTarget));

const DETAILS = [
  ["store_name", "Store name", 80],
  ["tagline", "Tagline", 120],
  ["description", "Short description", 300],
  ["announcement", "Announcement bar", 140],
  ["phone", "Phone", 20],
  ["whatsapp_number", "WhatsApp number", 20],
  ["email", "Email", 254],
  ["address", "Address", 200],
  ["facebook_url", "Facebook address", 200],
  ["instagram_url", "Instagram address", 200],
  ["x_url", "X address", 200],
  ["tiktok_url", "TikTok address", 200],
];
const CLAIMS = [
  ["genuine_products_approved", "Genuine products"],
  ["warranty_support_approved", "Warranty support"],
  ["delivery_options_approved", "Delivery options"],
  ["secure_checkout_approved", "Secure checkout"],
];

function StoreDetails() {
  const { data, error } = useApi("/admin/store-settings/");
  const action = useAction();
  if (!data) return error ? <ErrorBox error={error} /> : <FormsSkeleton fields={6} />;

  function submit(event) {
    event.preventDefault();
    const body = values(event);
    for (const [name] of CLAIMS) body[name] = name in body;
    action.run(() => staffApi("/admin/store-settings/", { method: "PATCH", body }));
  }
  return (
    <form onSubmit={submit} className={box}>
      <div className="grid gap-3 md:grid-cols-2">
        {DETAILS.map(([name, label, length]) => (
          <Field key={name} label={label}>
            <input name={name} defaultValue={data[name]} maxLength={length} className={input} />
          </Field>
        ))}
      </div>
      <fieldset>
        <legend className="text-sm font-semibold">Claims shown on the homepage. Tick only what the business can back up.</legend>
        {CLAIMS.map(([name, label]) => (
          <label key={name} className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" name={name} defaultChecked={data[name]} />
            {label}
          </label>
        ))}
      </fieldset>
      <Button type="submit" disabled={action.busy}>
        Save store details
      </Button>
      <Status action={action} />
    </form>
  );
}

function Branding() {
  const { data, error, reload } = useApi("/admin/store-settings/");
  if (!data) return error ? <ErrorBox error={error} /> : <FormsSkeleton fields={6} />;
  return <BrandingForms data={data} onSaved={reload} />;
}

function BrandingForms({ data, onSaved }) {
  const [custom, setCustom] = useState(Boolean(data.brand_color));
  const [color, setColor] = useState(data.brand_color || "#1558c0");
  const colorAction = useAction();
  const logoAction = useAction();

  function saveColor(event) {
    event.preventDefault();
    colorAction.run(async () => {
      await staffApi("/admin/store-settings/", { method: "PATCH", body: { brand_color: custom ? color : "" } });
      // The whole site takes its colour from the server, so load it again.
      window.location.reload();
    });
  }
  function saveLogo(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form);
    logoAction.run(async () => {
      await staffApi("/admin/store-logo/", { method: "PUT", body });
      form.reset();
      onSaved();
    });
  }
  const removeLogo = () =>
    logoAction.run(async () => {
      await staffApi("/admin/store-logo/", { method: "DELETE" });
      onSaved();
    }, "Logo removed.");

  return (
    <div className="space-y-4">
      <form onSubmit={saveLogo} className={box}>
        <h2 className="text-lg font-semibold">Logo</h2>
        {data.logo_url ? (
          <Image src={data.logo_url} alt="Current logo" width={160} height={40} unoptimized className="h-11 w-auto max-w-full object-contain" />
        ) : (
          <p className="text-sm text-muted">No logo yet. The store name is shown as text.</p>
        )}
        <Field label="JPEG, PNG or WEBP, up to 5 MB. A wide logo on a transparent background works best.">
          <input name="image" type="file" required accept="image/jpeg,image/png,image/webp" className={`${input} py-2`} />
        </Field>
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={logoAction.busy}>
            Upload logo
          </Button>
          {data.logo_url && (
            <Button variant="outline" onClick={removeLogo} disabled={logoAction.busy}>
              Remove logo
            </Button>
          )}
        </div>
        <Status action={logoAction} />
      </form>
      <form onSubmit={saveColor} className={box}>
        <h2 className="text-lg font-semibold">Brand colour</h2>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={custom} onChange={(event) => setCustom(event.target.checked)} />
          Use my own colour instead of the standard blue
        </label>
        {custom && (
          <Field label="Colour for buttons and links. It must be dark enough to read with white.">
            <input type="color" value={color} onChange={(event) => setColor(event.target.value)} className="h-11 w-24 rounded-md border border-field" />
          </Field>
        )}
        <Button type="submit" disabled={colorAction.busy}>
          Save colour
        </Button>
        <Status action={colorAction} />
      </form>
    </div>
  );
}

function PageDialog({ page, onClose, onSaved }) {
  const [title, setTitle] = useState(page.title);
  const [sections, setSections] = useState(() => page.sections.map((section, key) => ({ ...section, key })));
  const [approved, setApproved] = useState(page.is_approved);
  const [next, setNext] = useState(page.sections.length);
  const action = useAction();
  const faq = page.slug === "faqs";

  const change = (key, field, value) => setSections(sections.map((s) => (s.key === key ? { ...s, [field]: value } : s)));

  function submit() {
    const body = { title, is_approved: approved, sections: sections.map(({ heading, text }) => ({ heading, text })) };
    action.run(async () => {
      await staffApi(`/admin/pages/${page.slug}/`, { method: "PUT", body });
      onSaved(approved ? "Saved and published." : "Saved. Not visible to customers.");
    });
  }

  return (
    <FormDialog wide title={`Edit ${page.title}`} submitLabel="Save page" busy={action.busy} onClose={onClose} onSubmit={submit} footer={action.error && <ErrorBox error={action.error} />}>
      <div className="space-y-3">
      <Field label="Page title">
        <input value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={100} className={input} />
      </Field>
      {sections.map((section, index) => (
        <fieldset key={section.key} className="space-y-2 rounded-md bg-soft p-3">
          <legend className="sr-only">Section {index + 1}</legend>
          <Field label={faq ? "Question" : "Heading"}>
            <input value={section.heading} onChange={(event) => change(section.key, "heading", event.target.value)} required maxLength={200} className={input} />
          </Field>
          <Field label={faq ? "Answer" : "Text"}>
            <textarea value={section.text} onChange={(event) => change(section.key, "text", event.target.value)} required maxLength={5000} rows={4} className={`${input} py-2`} />
          </Field>
          <button type="button" className="min-h-11 text-sm underline" onClick={() => setSections(sections.filter((s) => s.key !== section.key))}>
            Remove this section
          </button>
        </fieldset>
      ))}
      <Button
        variant="outline"
        onClick={() => {
          setSections([...sections, { key: next, heading: "", text: "" }]);
          setNext(next + 1);
        }}
      >
        {faq ? "Add a question" : "Add a section"}
      </Button>
      <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
        <input type="checkbox" checked={approved} onChange={(event) => setApproved(event.target.checked)} />
        The business has approved this text. Show it to customers.
      </label>
      </div>
    </FormDialog>
  );
}

function Pages() {
  const { data, error, reload } = useApi("/admin/pages/");
  const dialog = useDialog();
  const page = data?.find((item) => item.slug === dialog.editing);
  return (
    <div className="space-y-3">
      <ErrorBox error={error} />
      <Notice>{dialog.notice}</Notice>
      {!data && !error && <RowsSkeleton count={5} className="h-16" />}
      <ul className="divide-y divide-line rounded-xl border border-line px-4">
        {data?.map((item) => (
          <li key={item.slug} className="flex items-center gap-3 py-2">
            <p className="min-w-0 flex-1 font-medium break-words">
              {item.title}
              <span className={`block text-xs font-semibold ${item.is_approved ? "text-green-800" : "text-amber-800"}`}>{item.is_approved ? "Published" : "Not published"}</span>
            </p>
            <Button variant="outline" aria-label={`Edit ${item.title}`} onClick={() => dialog.open(item.slug)}>
              Edit
            </Button>
          </li>
        ))}
      </ul>
      {page && (
        <PageDialog
          page={page}
          onClose={dialog.close}
          onSaved={(message) => {
            dialog.saved(message);
            reload();
          }}
        />
      )}
    </div>
  );
}

// Ghana time is UTC all year, so the box's value is the stored time.
const forInput = (iso) => (iso ? new Date(iso).toISOString().slice(0, 16) : "");
const fromInput = (value) => (value ? `${value}:00Z` : "");

function BannerDialog({ banner, onClose, onSaved }) {
  const action = useAction();
  function submit(event) {
    const body = new FormData(event.currentTarget);
    body.set("is_active", String(body.has("is_active")));
    for (const name of ["starts_at", "ends_at"]) body.set(name, fromInput(body.get(name)));
    if (!body.get("image")?.size) body.delete("image");
    action.run(async () => {
      await staffApi(banner.id ? `/admin/banners/${banner.id}/` : "/admin/banners/", { method: banner.id ? "PATCH" : "POST", body });
      onSaved("Banner saved.");
    });
  }
  const text = (name, label, props) => (
    <Field label={label}>
      <input name={name} defaultValue={banner[name]} className={input} {...props} />
    </Field>
  );

  return (
    <FormDialog wide title={banner.id ? "Edit banner" : "Add a banner"} submitLabel={banner.id ? "Save banner" : "Add banner"} busy={action.busy} onClose={onClose} onSubmit={submit} footer={action.error && <ErrorBox error={action.error} />}>
      <div className="grid gap-4 md:grid-cols-2">
        {text("headline", "Headline", { required: true, maxLength: 80 })}
        {text("copy", "Supporting text", { maxLength: 200 })}
        {text("cta_label", "Button label", { maxLength: 30 })}
        {text("cta_path", "Button goes to (for example /phones)", { maxLength: 200 })}
        {banner.image_url && <Image src={banner.image_url} alt="Current picture" width={240} height={144} unoptimized className="h-24 w-auto max-w-full rounded-lg bg-soft object-contain md:col-span-2" />}
        <Field label={banner.image_url ? "Replace the picture" : "Picture (optional)"}>
          <input name="image" type="file" accept="image/jpeg,image/png,image/webp" className={`${input} py-2`} />
        </Field>
        {text("image_alt", "Picture description", { maxLength: 150 })}
        <Field label="Show from (Ghana time, optional)">
          <input name="starts_at" type="datetime-local" defaultValue={forInput(banner.starts_at)} className={input} />
        </Field>
        <Field label="Show until (optional)">
          <input name="ends_at" type="datetime-local" defaultValue={forInput(banner.ends_at)} className={input} />
        </Field>
        {text("sort_order", "Order (0 is first)", { type: "number", min: 0, max: 100, defaultValue: banner.sort_order ?? 0 })}
        <label className="flex min-h-11 items-center gap-2 self-end text-sm">
          <input type="checkbox" name="is_active" defaultChecked={banner.is_active} />
          Active
        </label>
      </div>
    </FormDialog>
  );
}

function Banners() {
  const { data, error, reload } = useApi("/admin/banners/");
  const dialog = useDialog();
  const action = useAction();
  const add = useRef(null);
  const saved = (message) => {
    dialog.saved(message);
    reload();
  };
  const remove = (banner) => {
    if (!window.confirm(`Delete the banner "${banner.headline}"?`)) return;
    // Clears the "saved" message from an earlier edit.
    dialog.open(null);
    action.run(async () => {
      await staffApi(`/admin/banners/${banner.id}/`, { method: "DELETE" });
      reload();
      // The row that had focus is going.
      add.current.focus();
    }, "Banner deleted.");
  };
  return (
    <div className="space-y-3">
      <Button ref={add} onClick={() => dialog.open({})}>
        Add banner
      </Button>
      <ErrorBox error={error} />
      <Status action={action} />
      <Notice>{dialog.notice}</Notice>
      {!data && !error && <RowsSkeleton className="h-24" />}
      {data?.length === 0 && <p className="rounded-xl bg-soft p-6">No banners yet.</p>}
      <ul className="space-y-3">
        {data?.map((banner) => (
          <li key={banner.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
            {banner.image_url && <Image src={banner.image_url} alt="" width={120} height={72} unoptimized className="h-16 w-28 rounded-md bg-soft object-contain" />}
            <p className="min-w-0 flex-1 basis-40 font-medium break-words">
              {banner.headline}
              <span className={`block text-xs font-semibold ${banner.is_active ? "text-green-800" : "text-amber-800"}`}>{banner.is_active ? "Active" : "Not active"}</span>
            </p>
            <Button variant="outline" aria-label={`Edit ${banner.headline}`} onClick={() => dialog.open(banner)}>
              Edit
            </Button>
            <Button variant="outline" aria-label={`Delete ${banner.headline}`} disabled={action.busy} onClick={() => remove(banner)}>
              Delete
            </Button>
          </li>
        ))}
      </ul>
      {dialog.editing && <BannerDialog banner={dialog.editing} onClose={dialog.close} onSaved={saved} />}
    </div>
  );
}

const TABS = { details: ["Store details", StoreDetails], branding: ["Logo and colour", Branding], pages: ["Pages", Pages], banners: ["Homepage banners", Banners] };

export function Content() {
  const [tab, setTab] = useState("details");
  const Panel = TABS[tab][1];
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Content</h1>
      <div className="mb-4 flex flex-wrap gap-2">
        {Object.entries(TABS).map(([key, [label]]) => (
          <Button key={key} variant={tab === key ? "primary" : "outline"} aria-pressed={tab === key} onClick={() => setTab(key)}>
            {label}
          </Button>
        ))}
      </div>
      <Panel />
    </>
  );
}
