import Link from "next/link";

export function Section({ id, title, href, children }) {
  return (
    <section aria-labelledby={id} className="shell mt-10">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 id={id} className="text-base font-bold tracking-wide uppercase sm:text-lg">
          {title}
        </h2>
        {href && (
          <Link href={href} className="inline-flex min-h-11 items-center text-xs font-semibold uppercase hover:text-brand">
            View all<span className="sr-only"> {title}</span>
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
