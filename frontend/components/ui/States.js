export function EmptyState({ title, children, action }) {
  return (
    <div className="rounded-xl bg-soft px-6 py-14 text-center">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <div className="mx-auto mt-3 max-w-md text-muted">{children}</div>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = "" }) {
  return <span aria-hidden="true" className={`block animate-pulse rounded bg-line motion-reduce:animate-none forced-colors:bg-[GrayText] forced-colors:forced-color-adjust-none ${className}`} />;
}
