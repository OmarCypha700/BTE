"use client";

import { Button } from "@/components/ui/Button";
import { RowsSkeleton } from "@/components/ui/Skeletons";
import { staffApi } from "@/lib/staff-api";

import { ErrorBox, input, Status, useAction, useApi } from "./ui";

function Manager({ title, resource }) {
  const { data, error, reload } = useApi(`/admin/${resource}/`);
  const action = useAction();
  function send(path, method, body, form) {
    action.run(async () => {
      await staffApi(`/admin/${resource}/${path}`, { method, body });
      form?.reset();
      reload();
    });
  }
  const submit = (path, method) => (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    send(path, method, Object.fromEntries(new FormData(form)), method === "POST" ? form : null);
  };
  return (
    <section aria-label={title} className="rounded-xl border border-line p-4">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      <ErrorBox error={error} />
      {!data && !error && <RowsSkeleton />}
      <ul className="space-y-2">
        {data?.map((item) => (
          <li key={item.id}>
            <form onSubmit={submit(`${item.id}/`, "PATCH")} className="flex flex-wrap items-center gap-2">
              <input name="name" required defaultValue={item.name} aria-label={`Name of ${item.name}`} className={`${input} mt-0 min-w-0 flex-1`} />
              <Button type="submit" variant="outline">
                Rename
              </Button>
              <Button variant="outline" onClick={() => send(`${item.id}/`, "PATCH", { is_active: !item.is_active })}>
                {item.is_active ? "Hide" : "Show"}
              </Button>
              {!item.is_active && <span className="text-xs font-semibold text-amber-800">Hidden</span>}
            </form>
          </li>
        ))}
      </ul>
      <form onSubmit={submit("", "POST")} className="mt-4 flex gap-2">
        <input name="name" required maxLength={80} aria-label={`New ${title} name`} placeholder="New name" className={`${input} mt-0 min-w-0 flex-1`} />
        <Button type="submit" disabled={action.busy}>
          Add
        </Button>
      </form>
      <Status action={action} />
    </section>
  );
}

export function Taxonomy() {
  return (
    <>
      <h1 className="mb-4 text-2xl font-semibold">Categories and brands</h1>
      <p className="mb-4 text-sm text-muted">Hiding a category or brand also hides its products from the store.</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <Manager title="Categories" resource="categories" />
        <Manager title="Brands" resource="brands" />
      </div>
    </>
  );
}
