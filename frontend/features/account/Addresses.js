"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { RowsSkeleton } from "@/components/ui/Skeletons";
import { useAction, useApi } from "@/features/admin/ui";
import { staffApi } from "@/lib/staff-api";

import { Field, input, Problem, values } from "./fields";

function AddressForm({ address = {}, regions, onSaved, onCancel }) {
  const action = useAction();
  const fields = action.error?.details ?? {};

  function submit(event) {
    event.preventDefault();
    const body = values(event);
    body.is_default = "is_default" in body;
    action.run(async () => {
      await staffApi(address.id ? `/account/addresses/${address.id}/` : "/account/addresses/", {
        method: address.id ? "PATCH" : "POST",
        body,
      });
      onSaved();
    });
  }
  const text = (label, name, props) => <Field label={label} name={name} defaultValue={address[name]} error={fields[name]} {...props} />;

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-xl bg-soft p-4 sm:grid-cols-2">
      {text("Name for this address (optional)", "label", { maxLength: 40 })}
      {text("Full name", "full_name", { required: true, maxLength: 120, autoComplete: "name" })}
      {text("Phone number", "phone", { required: true, type: "tel", maxLength: 20, autoComplete: "tel" })}
      {text("House number and street", "address_line", { required: true, maxLength: 200, autoComplete: "street-address" })}
      {text("Area or locality", "area", { required: true, maxLength: 80 })}
      {text("Town or city", "city", { required: true, maxLength: 80 })}
      <Field label="Region" error={fields.region}>
        <select name="region" required defaultValue={address.region ?? ""} className={input}>
          <option value="">Choose…</option>
          {regions.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </Field>
      {text("Directions or landmark (optional)", "directions", { maxLength: 300 })}
      <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="is_default" defaultChecked={address.is_default} />
        Use this address by default
      </label>
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <Button type="submit" disabled={action.busy}>
          Save address
        </Button>
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
      <div className="sm:col-span-2">
        <Problem error={action.error} />
      </div>
    </form>
  );
}

export function Addresses() {
  const { data, error, reload } = useApi("/account/addresses/");
  const { data: options } = useApi("/delivery/options/");
  const [editing, setEditing] = useState(null);
  const action = useAction();

  const saved = () => {
    setEditing(null);
    reload();
  };
  const remove = (address) => {
    if (!window.confirm("Delete this address?")) return;
    action.run(async () => {
      await staffApi(`/account/addresses/${address.id}/`, { method: "DELETE" });
      reload();
    });
  };

  return (
    <section aria-labelledby="addresses">
      <h2 id="addresses" className="mb-3 text-lg font-semibold">
        Saved addresses
      </h2>
      <Problem error={error ?? action.error} />
      {!data && !error && <RowsSkeleton count={2} className="h-28" />}
      {data?.length === 0 && <p className="mb-3 text-muted">You have no saved addresses.</p>}
      <ul className="mb-3 grid gap-3 sm:grid-cols-2">
        {data?.map((address) => (
          <li key={address.id} className="rounded-xl border border-line p-4 text-sm break-words">
            <p className="font-semibold">
              {address.label || address.full_name}
              {address.is_default && <span className="ml-2 text-xs text-brand">Default</span>}
            </p>
            <p>{address.full_name} · {address.phone}</p>
            <p className="text-muted">{[address.address_line, address.area, address.city, address.region].join(", ")}</p>
            <div className="mt-2 flex gap-4">
              <button type="button" className="min-h-11 font-semibold text-brand underline" onClick={() => setEditing(address)}>
                Edit
              </button>
              <button type="button" className="min-h-11 underline" onClick={() => remove(address)}>
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
      {editing && options ? (
        <AddressForm key={editing.id ?? "new"} address={editing} regions={options.regions} onSaved={saved} onCancel={() => setEditing(null)} />
      ) : (
        <Button variant="outline" onClick={() => setEditing({})}>
          Add an address
        </Button>
      )}
    </section>
  );
}
