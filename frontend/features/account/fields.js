export const input = "mt-1 min-h-11 w-full rounded-md border border-field bg-white px-3 text-base";

export function Field({ label, error, className = "", children, ...props }) {
  return (
    <label className={`block text-sm font-medium ${className}`}>
      {label}
      {children ?? <input aria-invalid={error ? true : undefined} className={input} {...props} />}
      {error && <span className="mt-1 block text-red-700">{[error].flat().join(" ")}</span>}
    </label>
  );
}

export function Problem({ error }) {
  return (
    <p role="alert" className="text-sm font-semibold text-red-700 empty:hidden">
      {error?.message}
    </p>
  );
}

export const values = (event) => Object.fromEntries(new FormData(event.currentTarget));
