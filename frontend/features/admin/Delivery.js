"use client";

import { Button } from "@/components/ui/Button";
import { FormDialog } from "@/components/ui/FormDialog";
import { RowsSkeleton } from "@/components/ui/Skeletons";
import { staffApi } from "@/lib/staff-api";

import { formatGHS } from "@/lib/money.mjs";

import { ErrorBox, Field, input, Notice, useAction, useApi, useDialog } from "./ui";

function MethodDialog({ method, regions, onClose, onSaved }) {
  const action = useAction();
  function submit(event) {
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form);
    body.regions = form.getAll("regions");
    body.is_active = form.has("is_active");
    action.run(async () => {
      await staffApi(method ? `/admin/delivery-methods/${method.id}/` : "/admin/delivery-methods/", {
        method: method ? "PATCH" : "POST",
        body,
      });
      onSaved(`${body.name} saved.`);
    });
  }
  return (
    <FormDialog title={method ? `Edit ${method.name}` : "Add a delivery option"} submitLabel={method ? "Save" : "Add option"} busy={action.busy} onClose={onClose} onSubmit={submit} footer={action.error && <ErrorBox error={action.error} />}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" className="sm:col-span-2">
          <input name="name" required maxLength={80} defaultValue={method?.name} className={input} />
        </Field>
        <Field label="Type">
          <select name="kind" defaultValue={method?.kind ?? "delivery"} className={input}>
            <option value="delivery">Delivery</option>
            <option value="pickup">Collection</option>
          </select>
        </Field>
        <Field label="Fee (GH₵)">
          <input name="fee" required inputMode="decimal" pattern="\d+(\.\d{1,2})?" defaultValue={method?.fee} className={input} />
        </Field>
        <Field label="Description shown to customers" className="sm:col-span-2">
          <input name="description" maxLength={300} defaultValue={method?.description} className={input} />
        </Field>
        <details className="text-sm sm:col-span-2">
          <summary className="min-h-9 cursor-pointer font-medium">Regions covered ({method?.regions.length || "all"})</summary>
          <p className="text-muted">Tick none to cover every region. Regions apply to delivery only.</p>
          <div className="mt-2 grid grid-cols-2 gap-1">
            {regions.map((name) => (
              <label key={name} className="flex min-h-9 items-center gap-2">
                <input type="checkbox" name="regions" value={name} defaultChecked={method?.regions.includes(name)} />
                {name}
              </label>
            ))}
          </div>
        </details>
        <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="is_active" defaultChecked={method?.is_active} />
          Offer this at checkout
          {method?.is_demo && <strong className="text-amber-800">(sample, not a real fee)</strong>}
        </label>
      </div>
    </FormDialog>
  );
}

export function Delivery() {
  const { data, error, reload } = useApi("/admin/delivery-methods/");
  const dialog = useDialog();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Delivery options</h1>
        {data && <Button onClick={() => dialog.open({ method: null })}>Add option</Button>}
      </div>
      <p className="text-sm text-muted">Checkout is closed while no option is offered. Enter only fees and coverage you can honour.</p>
      <ErrorBox error={error} />
      <Notice>{dialog.notice}</Notice>
      {!data && !error && <RowsSkeleton className="h-24" />}
      {data?.results.length === 0 && <p className="rounded-xl bg-soft p-6">No delivery options yet.</p>}
      <ul className="space-y-3">
        {data?.results.map((method) => (
          <li key={method.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-4">
            <div className="min-w-0 flex-1 basis-52 text-sm break-words">
              <p className="text-base font-semibold">{method.name}</p>
              <p className="text-muted">
                {method.kind === "pickup" ? "Collection" : `Delivery, ${method.regions.length ? `${method.regions.length} of ${data.regions.length} regions` : "all regions"}`}, {formatGHS(method.fee)}
              </p>
              <p className={`font-semibold ${method.is_active ? "text-green-800" : "text-amber-800"}`}>
                {method.is_active ? "Offered at checkout" : "Not offered"}
                {method.is_demo && " (sample, not a real fee)"}
              </p>
            </div>
            <Button variant="outline" aria-label={`Edit ${method.name}`} onClick={() => dialog.open({ method })}>
              Edit
            </Button>
          </li>
        ))}
      </ul>
      {dialog.editing && (
        <MethodDialog
          method={dialog.editing.method}
          regions={data.regions}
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
