"use client";

import Image from "next/image";

import { Button } from "@/components/ui/Button";
import { FormDialog } from "@/components/ui/FormDialog";
import { RowsSkeleton } from "@/components/ui/Skeletons";
import { staffApi } from "@/lib/staff-api";

import { ErrorBox, Field, input, Notice, Status, useAction, useApi, useDialog } from "./ui";

function ItemDialog({ noun, resource, pictured, item, onClose, onSaved }) {
  const action = useAction();
  function submit(event) {
    const form = new FormData(event.currentTarget);
    // Always sent: a multipart request without it would mean "hidden".
    form.set("is_active", String(form.has("is_active")));
    if (!form.get("image")?.size) form.delete("image");
    action.run(async () => {
      await staffApi(`/admin/${resource}/${item.id ? `${item.id}/` : ""}`, {
        method: item.id ? "PATCH" : "POST",
        body: pictured ? form : Object.fromEntries(form),
      });
      onSaved(`${form.get("name")} saved.`);
    });
  }
  return (
    <FormDialog title={item.id ? `Edit ${item.name}` : `Add a ${noun}`} submitLabel={item.id ? "Save" : `Add ${noun}`} busy={action.busy} onClose={onClose} onSubmit={submit} footer={action.error && <ErrorBox error={action.error} />}>
      <div className="grid gap-4">
        <Field label="Name">
          <input name="name" required maxLength={80} defaultValue={item.name} className={input} />
        </Field>
        <Field label="Short description (optional)">
          <input name="description" maxLength={300} defaultValue={item.description} className={input} />
        </Field>
        <Field label="Order in lists (0 is first)">
          <input name="sort_order" type="number" min={0} max={32767} required defaultValue={item.sort_order ?? 0} className={input} />
        </Field>
        {pictured && (
          <>
            {item.image_url && (
              <div className="flex flex-wrap items-center gap-4">
                <Image src={item.image_url} alt="Current picture" width={120} height={96} unoptimized className="h-24 w-30 rounded-lg bg-soft object-contain" />
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input type="checkbox" name="remove_image" value="true" />
                  Remove this picture
                </label>
              </div>
            )}
            <Field label={item.image_url ? "Replace the picture" : "Picture for the shop (optional)"}>
              <input name="image" type="file" accept="image/jpeg,image/png,image/webp" className={`${input} py-2`} />
              <span className="mt-1 block text-xs font-normal text-muted">JPEG, PNG or WEBP, up to 5 MB. Without one, a drawing is shown.</span>
            </Field>
          </>
        )}
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="is_active" defaultChecked={item.is_active ?? true} />
          Show in the store
        </label>
      </div>
    </FormDialog>
  );
}

function Manager({ title, noun, resource, pictured = false }) {
  const { data, error, reload } = useApi(`/admin/${resource}/`);
  const action = useAction();
  const dialog = useDialog();
  const toggle = (item) => {
    dialog.open(null);
    return action.run(async () => {
      await staffApi(`/admin/${resource}/${item.id}/`, { method: "PATCH", body: { is_active: !item.is_active } });
      reload();
    });
  };
  return (
    <section aria-label={title} className="rounded-xl border border-line p-4">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        <Button onClick={() => dialog.open({})}>Add {noun}</Button>
      </div>
      <ErrorBox error={error} />
      {!data && !error && <RowsSkeleton className="h-16" />}
      {data?.length === 0 && <p className="rounded-lg bg-soft p-4 text-sm">None yet.</p>}
      <ul className="divide-y divide-line">
        {data?.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center gap-3 py-2">
            {pictured &&
              (item.image_url ? (
                <Image src={item.image_url} alt="" width={56} height={48} unoptimized className="h-12 w-14 rounded-md bg-soft object-contain" />
              ) : (
                <span className="grid h-12 w-14 place-items-center rounded-md bg-soft text-xs text-muted">None</span>
              ))}
            <p className="min-w-0 flex-1 basis-24 font-medium break-words">
              {item.name}
              {!item.is_active && <span className="block text-xs font-semibold text-amber-800">Hidden</span>}
            </p>
            <Button variant="outline" aria-label={`Edit ${item.name}`} onClick={() => dialog.open(item)}>
              Edit
            </Button>
            <Button variant="outline" aria-label={`${item.is_active ? "Hide" : "Show"} ${item.name}`} disabled={action.busy} onClick={() => toggle(item)}>
              {item.is_active ? "Hide" : "Show"}
            </Button>
          </li>
        ))}
      </ul>
      <Status action={action} />
      <Notice>{dialog.notice}</Notice>
      {dialog.editing && (
        <ItemDialog
          noun={noun}
          resource={resource}
          pictured={pictured}
          item={dialog.editing}
          onClose={dialog.close}
          onSaved={(message) => {
            dialog.saved(message);
            reload();
          }}
        />
      )}
    </section>
  );
}

export function Taxonomy() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Categories and brands</h1>
      <p className="mb-4 text-sm text-muted">Hiding a category or brand also hides its products from the store.</p>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Manager title="Categories" noun="category" resource="categories" pictured />
        <Manager title="Brands" noun="brand" resource="brands" />
      </div>
    </>
  );
}
