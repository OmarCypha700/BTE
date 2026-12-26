"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { staffApi } from "@/lib/staff-api";

import { ErrorBox, Field, input, Status, useAction, useApi } from "./ui";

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
  if (!data) return <ErrorBox error={error} />;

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

function PageEditor({ page, onSaved }) {
  const [title, setTitle] = useState(page.title);
  const [sections, setSections] = useState(() => page.sections.map((section, key) => ({ ...section, key })));
  const [approved, setApproved] = useState(page.is_approved);
  const [next, setNext] = useState(page.sections.length);
  const action = useAction();
  const faq = page.slug === "faqs";

  const change = (key, field, value) => setSections(sections.map((s) => (s.key === key ? { ...s, [field]: value } : s)));

  function submit(event) {
    event.preventDefault();
    const body = { title, is_approved: approved, sections: sections.map(({ heading, text }) => ({ heading, text })) };
    action.run(
      async () => {
        await staffApi(`/admin/pages/${page.slug}/`, { method: "PUT", body });
        onSaved();
      },
      approved ? "Saved and published." : "Saved. Not visible to customers.",
    );
  }

  return (
    <form onSubmit={submit} className={box}>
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
      <Button type="submit" disabled={action.busy}>
        Save page
      </Button>
      <Status action={action} />
    </form>
  );
}

function Pages() {
  const { data, error, reload } = useApi("/admin/pages/");
  const [slug, setSlug] = useState("about");
  const page = data?.find((item) => item.slug === slug);
  return (
    <div className="space-y-3">
      <ErrorBox error={error} />
      {data && (
        <Field label="Page">
          <select
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
            className={input}
          >
            {data.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.title} {item.is_approved ? "(published)" : "(not published)"}
              </option>
            ))}
          </select>
        </Field>
      )}
      {page && <PageEditor key={slug} page={page} onSaved={reload} />}
    </div>
  );
}

// Ghana time is UTC all year, so the box's value is the stored time.
const forInput = (iso) => (iso ? new Date(iso).toISOString().slice(0, 16) : "");
const fromInput = (value) => (value ? `${value}:00Z` : "");

function BannerForm({ banner = {}, onSaved }) {
  const action = useAction();
  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = new FormData(form);
    body.set("is_active", String(body.has("is_active")));
    for (const name of ["starts_at", "ends_at"]) body.set(name, fromInput(body.get(name)));
    if (!body.get("image")?.size) body.delete("image");
    action.run(async () => {
      await staffApi(banner.id ? `/admin/banners/${banner.id}/` : "/admin/banners/", { method: banner.id ? "PATCH" : "POST", body });
      if (!banner.id) form.reset();
      onSaved();
    });
  }
  const remove = () => {
    if (!window.confirm("Delete this banner?")) return;
    action.run(async () => {
      await staffApi(`/admin/banners/${banner.id}/`, { method: "DELETE" });
      onSaved();
    }, "Deleted.");
  };
  const text = (name, label, props) => (
    <Field label={label}>
      <input name={name} defaultValue={banner[name]} className={input} {...props} />
    </Field>
  );

  return (
    <form onSubmit={submit} className={box}>
      <div className="grid gap-3 md:grid-cols-2">
        {text("headline", "Headline", { required: true, maxLength: 80 })}
        {text("copy", "Supporting text", { maxLength: 200 })}
        {text("cta_label", "Button label", { maxLength: 30 })}
        {text("cta_path", "Button goes to (for example /phones)", { maxLength: 200 })}
        {text("image_alt", "Picture description", { maxLength: 150 })}
        <Field label={banner.image_url ? "Replace the picture" : "Picture (optional)"}>
          <input name="image" type="file" accept="image/jpeg,image/png,image/webp" className={`${input} py-2`} />
        </Field>
        <Field label="Show from (Ghana time, optional)">
          <input name="starts_at" type="datetime-local" defaultValue={forInput(banner.starts_at)} className={input} />
        </Field>
        <Field label="Show until (optional)">
          <input name="ends_at" type="datetime-local" defaultValue={forInput(banner.ends_at)} className={input} />
        </Field>
        {text("sort_order", "Order (0 is first)", { type: "number", min: 0, max: 100, defaultValue: banner.sort_order ?? 0 })}
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" name="is_active" defaultChecked={banner.is_active} />
        Active
      </label>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={action.busy}>
          {banner.id ? "Save banner" : "Add banner"}
        </Button>
        {banner.id && (
          <Button variant="outline" onClick={remove} disabled={action.busy}>
            Delete
          </Button>
        )}
      </div>
      <Status action={action} />
    </form>
  );
}

function Banners() {
  const { data, error, reload } = useApi("/admin/banners/");
  return (
    <div className="space-y-4">
      <ErrorBox error={error} />
      {data?.map((banner) => <BannerForm key={banner.id} banner={banner} onSaved={reload} />)}
      {data && (
        <>
          <h2 className="text-lg font-semibold">New banner</h2>
          <BannerForm onSaved={reload} />
        </>
      )}
    </div>
  );
}

const TABS = { details: ["Store details", StoreDetails], pages: ["Pages", Pages], banners: ["Homepage banners", Banners] };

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
