import Link from "next/link";

const base =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-5 text-sm font-semibold transition-colors active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50";
const variants = {
  primary: "bg-brand text-white hover:bg-brand-dark",
  outline: "border border-line bg-white text-ink hover:border-brand hover:text-brand",
};

export function ButtonLink({ href, variant = "primary", className = "", children }) {
  return (
    <Link href={href} className={`${base} ${variants[variant]} ${className}`}>
      {children}
    </Link>
  );
}

export function Button({ variant = "primary", className = "", ...props }) {
  return <button type="button" className={`${base} ${variants[variant]} ${className}`} {...props} />;
}
