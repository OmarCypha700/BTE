"use client";

import { Button } from "@/components/ui/Button";
import { FormsSkeleton } from "@/components/ui/Skeletons";
import { staffApi } from "@/lib/staff-api";

import { ErrorBox, Field, input, Status, useAction, useApi } from "./ui";

function MethodForm({ method, regions, onSaved }) {
  const action = useAction();
  function submit(event) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const body = Object.fromEntries(form);
    body.regions = form.getAll("regions");
    body.is_active = form.has("is_active");
    action.run(async () => {
      await staffApi(method ? `/admin/delivery-methods/${method.id}/` : "/admin/delivery-methods/", {
        method: method ? "PATCH" : "POST",
        body,
      });
      if (!method) element.reset();
      onSaved();
    });
  }
  return (
    <form onSubmit={submit} aria-label={method ? method.name : "New delivery option"} className="grid gap-3 rounded-xl border border-line p-4 sm:grid-cols-3">
      <Field label="Name">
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
      <Field label="Description shown to customers" className="sm:col-span-3">
        <input name="description" maxLength={300} defaultValue={method?.description} className={input} />
      </Field>
      <details className="text-sm sm:col-span-3">
        <summary className="min-h-9 cursor-pointer font-medium">
          Regions covered ({method?.regions.length || "all"})
        </summary>
        <p className="text-muted">Tick none to cover every region. Regions apply to delivery only.</p>
        <div className="mt-2 grid grid-cols-2 gap-1 md:grid-cols-4">
          {regions.map((name) => (
            <label key={name} className="flex min-h-9 items-center gap-2">
              <input type="checkbox" name="regions" value={name} defaultChecked={method?.regions.includes(name)} />
              {name}
            </label>
          ))}
        </div>
      </details>
      <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-3">
        <input type="checkbox" name="is_active" defaultChecked={method?.is_active} />
        Offer this at checkout
        {method?.is_demo && <strong className="text-amber-800">(sample, not a real fee)</strong>}
      </label>
      <div className="space-y-2 sm:col-span-3">
        <Status action={action} />
        <Button type="submit" variant={method ? "outline" : "primary"} disabled={action.busy}>
          {method ? "Save" : "Add option"}
        </Button>
      </div>
    </form>
  );
}

export function Delivery() {
  const { data, error, reload } = useApi("/admin/delivery-methods/");
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Delivery options</h1>
      <p className="text-sm text-muted">Checkout is closed while no option is offered. Enter only fees and coverage you can honour.</p>
      <ErrorBox error={error} />
      {!data && !error && <FormsSkeleton count={2} />}
      {data && (
        <>
          {data.results.map((method) => (
            <MethodForm key={method.id} method={method} regions={data.regions} onSaved={reload} />
          ))}
          <h2 className="text-lg font-semibold">Add an option</h2>
          <MethodForm regions={data.regions} onSaved={reload} />
        </>
      )}
    </div>
  );
}
