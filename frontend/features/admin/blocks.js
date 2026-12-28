"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";

/** The building blocks shared by the dashboard and the reports. */

export function Panel({ title, action, className = "", children, busy }) {
  return (
    <section aria-busy={busy || undefined} className={`min-w-0 rounded-xl border border-line p-4 sm:p-5 ${busy ? "opacity-60" : ""} ${className}`}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function More({ href, children }) {
  return (
    <Link href={href} className="-my-2 inline-flex min-h-11 items-center text-sm font-semibold text-brand hover:underline">
      {children}
    </Link>
  );
}

/** Headline figures as one ruled band: [{ label, value, note, href }]. */
export function Figures({ items, busy }) {
  const columns = items.length === 2 ? "" : items.length === 3 ? "sm:grid-cols-3" : "lg:grid-cols-4";
  return (
    <dl aria-busy={busy || undefined} className={`grid gap-px overflow-hidden rounded-xl border border-line bg-line ${items.length > 1 ? "grid-cols-2 max-[359px]:grid-cols-1" : ""} ${columns} ${busy ? "opacity-60" : ""}`}>
      {items.map((item, index) => (
        <div key={item.label} className={`@container relative bg-white p-3 sm:p-5 ${items.length % 2 && index === 0 ? "col-span-2 max-[359px]:col-span-1 sm:col-span-1" : ""} ${item.href ? "hover:bg-soft" : ""}`}>
          <dt className="text-sm text-muted">
            {item.href ? (
              <Link href={item.href} className="after:absolute after:inset-0">
                {item.label}
              </Link>
            ) : (
              item.label
            )}
          </dt>
          <dd className="mt-1 text-[length:clamp(0.9375rem,10.5cqi,1.5rem)] font-semibold tracking-tight break-words tabular-nums">{item.value}</dd>
          {item.note && <dd className="mt-1 text-xs text-muted">{item.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

export function Segmented({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-lg bg-soft p-1">
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === value}
          onClick={() => onChange(key)}
          className="min-h-11 cursor-pointer rounded-md px-3 text-sm font-semibold text-muted hover:text-ink aria-pressed:bg-white aria-pressed:text-ink aria-pressed:shadow-sm"
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function Disclosure({ summary, children }) {
  return (
    <details className="group mt-3">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-muted hover:text-ink">
        <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" />
        {summary}
      </summary>
      {children}
    </details>
  );
}

/** A table on wide screens; label and value lines per row on phones. The first of each row is its key. */
export function Table({ caption, columns, rows, empty }) {
  if (!rows.length) return <p className="text-sm text-muted">{empty}</p>;
  return (
    // Focusable so that keyboard users can scroll a long or wide table.
    <div className="max-h-96 overflow-auto" tabIndex={0} role="region" aria-label={caption}>
      <table role="table" className="stack w-full text-left text-sm md:min-w-[28rem]">
        <caption className="sr-only">{caption}</caption>
        <thead role="rowgroup">
          <tr role="row" className="border-b border-line text-muted">
            {columns.map((column, index) => (
              <th key={column} role="columnheader" scope="col" className={`sticky top-0 bg-white py-2 pr-3 font-medium last:pr-0 ${index ? "md:text-right" : ""}`}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map(([key, ...cells]) => (
            <tr key={key} role="row" className="border-b border-line last:border-0">
              {cells.map((value, index) => (
                <td key={columns[index]} role="cell" data-label={columns[index]} className={`py-2 pr-3 tabular-nums last:pr-0 ${index ? "md:text-right" : ""}`}>
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
