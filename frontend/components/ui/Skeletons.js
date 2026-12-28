// Loading placeholders shaped like each page. They reuse the pages' own layout
// classes, so content arrives where the placeholder was.

import { Skeleton as Bone } from "./States";

/** Announces "Loading" once and hides the shapes from screen readers. */
function Loading({ className = "", quiet = false, children }) {
  return (
    <>
      {!quiet && (
        <span role="status" className="sr-only">
          Loading
        </span>
      )}
      <div aria-hidden="true" data-skeleton="" className={className}>
        {children}
      </div>
    </>
  );
}

const times = (count, render) => Array.from({ length: count }, (_, index) => render(index));
const widths = ["w-full", "w-11/12", "w-2/3"];

function Lines({ count = 3, className = "" }) {
  return (
    <div className={`space-y-2 ${className}`}>
      {times(count, (i) => (
        <Bone key={i} className={`h-4 ${i === count - 1 ? "w-2/3" : widths[i % 2]}`} />
      ))}
    </div>
  );
}

/** A label above a text box. */
function FieldBone({ className = "" }) {
  return (
    <div className={className}>
      <Bone className="h-4 w-24" />
      <Bone className="mt-2 h-11 w-full rounded-md" />
    </div>
  );
}

const Title = ({ className = "w-48" }) => <Bone className={`h-8 ${className}`} />;

// ---- Storefront ----

export function HeroSkeleton() {
  return (
    <Loading className="shell pt-3">
      <div className="grid items-center gap-4 rounded-2xl bg-soft px-6 py-8 sm:px-10 md:grid-cols-[2fr_3fr] md:py-12 lg:px-16">
        <div>
          <Bone className="h-10 w-full max-w-sm sm:h-12 lg:h-14" />
          <Bone className="mt-3 h-10 w-2/3 max-w-xs sm:h-12 lg:h-14" />
          <Lines count={3} className="mt-5 max-w-sm" />
          <Bone className="mt-6 h-11 w-32 rounded-md" />
        </div>
        <Bone className="aspect-[5/3] w-full rounded-xl" />
      </div>
    </Loading>
  );
}

export function CategoriesSkeleton() {
  return (
    <Loading quiet>
      <div className="shell mt-6 grid grid-cols-3 gap-2 sm:gap-4">
        {times(3, (i) => (
          <Bone key={i} className="h-24 rounded-lg sm:h-11" />
        ))}
      </div>
      <div className="shell mt-10 hidden sm:block">
        <SectionHeading />
        <div className="grid gap-3 sm:grid-cols-3 sm:gap-4">
          {times(3, (i) => (
            <div key={i} className="rounded-xl bg-soft p-5">
              <Bone className="mx-auto aspect-[5/4] w-full max-w-56" />
              <Bone className="mx-auto mt-3 h-4 w-24" />
            </div>
          ))}
        </div>
      </div>
    </Loading>
  );
}

function SectionHeading() {
  return (
    <div className="mb-4 flex min-h-11 items-center justify-between">
      <Bone className="h-6 w-40" />
      <Bone className="h-4 w-16" />
    </div>
  );
}

function ProductCardBone() {
  return (
    <div className="rounded-xl bg-soft p-3 sm:p-4">
      <Bone className="h-6 w-20" />
      <Bone className="my-2 aspect-[5/4] w-full" />
      <Bone className="h-3 w-16" />
      <Bone className="mt-2 h-4 w-3/4" />
      <Bone className="mt-2 h-3 w-12" />
      <Bone className="mt-3 h-5 w-24" />
    </div>
  );
}

const ProductGridBone = ({ count, className = "md:grid-cols-4" }) => (
  <div className={`grid grid-cols-2 gap-3 sm:gap-4 ${className}`}>
    {times(count, (i) => (
      <ProductCardBone key={i} />
    ))}
  </div>
);

export function ProductRowSkeleton() {
  return (
    <Loading quiet className="shell mt-10">
      <SectionHeading />
      <ProductGridBone count={4} />
    </Loading>
  );
}

function ListingBody() {
  return (
    <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
      <div className="rounded-lg border border-line p-3 lg:hidden">
        <Bone className="my-2 h-5 w-40" />
      </div>
      <div className="hidden space-y-3 lg:block">
        {times(7, (i) => (
          <FieldBone key={i} />
        ))}
        <Bone className="h-11 w-full rounded-md" />
      </div>
      <div>
        <Bone className="mb-3 h-5 w-24" />
        <ProductGridBone count={8} className="md:grid-cols-3 xl:grid-cols-4" />
      </div>
    </div>
  );
}

export function ListingSkeleton() {
  return (
    <Loading>
      <ListingBody />
    </Loading>
  );
}

/** A listing whose title is not known yet, such as a brand's page. */
export function ListingPageSkeleton() {
  return (
    <Loading className="shell py-6">
      <Bone className="my-2.5 h-4 w-28" />
      <Title />
      <Bone className="mt-2 h-4 w-64 max-w-full" />
      <div className="mt-6">
        <ListingBody />
      </div>
    </Loading>
  );
}

/** Matches a product with photos: a square picture, then price, options and button. */
export function ProductSkeleton() {
  return (
    <Loading className="shell py-6">
      <Bone className="mb-5 h-4 w-56 max-w-full" />
      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <div className="rounded-xl bg-soft p-4">
            <Bone className="aspect-square w-full rounded-xl" />
          </div>
        </div>
        <div>
          <Bone className="h-4 w-24" />
          <Title className="mt-2 w-3/4" />
          <Lines count={2} className="mt-4" />
          <Bone className="mt-3 h-6 w-20" />
          <Bone className="mt-3 h-9 w-44" />
          <Bone className="mt-2 h-4 w-20" />
          <Bone className="mt-2 h-3 w-28" />
          <Bone className="mt-5 mb-2 h-4 w-32" />
          <div className="grid gap-2">
            <Bone className="h-11 rounded-md" />
            <Bone className="h-11 rounded-md" />
          </div>
          <Bone className="mt-5 h-11 w-full rounded-md" />
          <div className="mt-9 space-y-4 border-t border-line pt-4">
            <Lines count={2} />
            <Lines count={2} />
          </div>
        </div>
      </div>
    </Loading>
  );
}

export function BrandsSkeleton() {
  return (
    <Loading className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {times(8, (i) => (
        <Bone key={i} className="h-20 rounded-xl" />
      ))}
    </Loading>
  );
}

export function ContactSkeleton() {
  return (
    <Loading className="divide-y divide-line border-y border-line">
      {times(4, (i) => (
        <div key={i} className="grid grid-cols-[7rem_1fr] items-center gap-3 py-2">
          <Bone className="h-4 w-20" />
          <div className="flex min-h-11 items-center">
            <Bone className="h-4 w-48 max-w-full" />
          </div>
        </div>
      ))}
    </Loading>
  );
}

export function ArticleSkeleton() {
  return (
    <Loading>
      <Title className="mb-6 w-56" />
      {times(3, (i) => (
        <div key={i} className="mb-6">
          <Bone className="mb-3 h-5 w-40" />
          <Lines />
        </div>
      ))}
    </Loading>
  );
}

export function CartBodySkeleton() {
  return (
    <Loading className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <div className="space-y-3">
        {times(2, (i) => (
          <div key={i} className="flex gap-3 rounded-xl border border-line p-3 sm:p-4">
            <Bone className="size-20 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1">
              <Bone className="h-5 w-2/3" />
              <Bone className="mt-2 h-4 w-24" />
              <Bone className="mt-3 h-11 w-40 max-w-full rounded-md" />
            </div>
          </div>
        ))}
      </div>
      <SummaryBone />
    </Loading>
  );
}

function SummaryBone() {
  return (
    <div className="space-y-4 rounded-xl bg-soft p-4">
      <Lines />
      <Bone className="h-11 w-full rounded-md" />
      <Bone className="h-11 w-full rounded-md" />
    </div>
  );
}

export function CartSkeleton() {
  return (
    <div className="shell py-6">
      <Title className="mb-5 w-40" />
      <CartBodySkeleton />
    </div>
  );
}

export function CheckoutSkeleton() {
  return (
    <Loading className="shell py-6">
      <Title className="mb-5 w-40" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Bone className="h-6 w-32 sm:col-span-2" />
            <FieldBone />
            <FieldBone />
            <FieldBone className="sm:col-span-2" />
          </div>
          <div className="space-y-2">
            <Bone className="mb-3 h-6 w-40" />
            <Bone className="h-16 rounded-md" />
            <Bone className="h-16 rounded-md" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FieldBone className="sm:col-span-2" />
            <FieldBone />
            <FieldBone />
          </div>
        </div>
        <SummaryBone />
      </div>
    </Loading>
  );
}

export function OrderSkeleton() {
  return (
    <Loading className="shell max-w-3xl py-8">
      <Title className="w-64 max-w-full" />
      <Bone className="mt-2 h-4 w-40" />
      <div className="mt-4 grid gap-3 rounded-xl bg-soft p-4 sm:grid-cols-2">
        <Lines count={2} />
        <Lines count={2} />
      </div>
      <Bone className="mt-8 mb-3 h-6 w-20" />
      <div className="divide-y divide-line border-y border-line">
        {times(2, (i) => (
          <div key={i} className="flex justify-between gap-4 py-3">
            <Bone className="h-4 w-1/2" />
            <Bone className="h-4 w-20" />
          </div>
        ))}
      </div>
      <Lines className="mt-4 ml-auto max-w-xs" />
    </Loading>
  );
}

/** The sign-in form, which is what most visitors are about to see. */
export function AccountSkeleton() {
  return (
    <Loading className="shell max-w-sm py-10">
      <Title className="mb-5 w-32" />
      <div className="space-y-4">
        <FieldBone />
        <FieldBone />
        <Bone className="h-11 w-full rounded-md" />
      </div>
      <Bone className="mt-6 h-4 w-full" />
    </Loading>
  );
}

export function ResetSkeleton() {
  return (
    <Loading className="shell max-w-sm py-10">
      <Title className="mb-5 w-56 max-w-full" />
      <FieldBone />
      <Bone className="mt-4 h-11 w-full rounded-md" />
      <Bone className="mt-4 h-11 w-full rounded-md" />
    </Loading>
  );
}

/** Rows inside a page that is already on screen. */
export function RowsSkeleton({ count = 3, className = "h-11" }) {
  return (
    <Loading className="space-y-3">
      {times(count, (i) => (
        <Bone key={i} className={`w-full rounded-md ${className}`} />
      ))}
    </Loading>
  );
}

// ---- Staff screens ----

export function CardsSkeleton({ count = 7, className = "grid-cols-2 xl:grid-cols-4", wideFirst = true }) {
  return (
    <Loading className={`grid gap-3 ${className}`}>
      {times(count, (i) => (
        <div key={i} className={`rounded-xl bg-soft p-4 ${wideFirst && i === 0 ? "col-span-2 xl:col-span-1" : ""}`}>
          <Bone className="h-9 w-16" />
          <Bone className="mt-2 h-4 w-24 max-w-full" />
        </div>
      ))}
    </Loading>
  );
}

/** A table on wide screens; label and value lines per row below that, like the real ones.
    `fields` draws the input boxes of the stock table. */
export function TableSkeleton({ rows = 6, quiet = false, fields = false }) {
  return (
    <Loading quiet={quiet}>
      <div className="hidden border-b border-line p-2 md:block">
        <Bone className="h-5 w-full" />
      </div>
      {times(rows, (i) => (
        <div key={i}>
          <div className={`hidden gap-4 border-b border-line p-2 md:grid ${fields ? "grid-cols-[2fr_1fr_6rem_6rem_2fr_5rem]" : "grid-cols-[2fr_1fr_1fr]"}`}>
            {times(fields ? 6 : 3, (j) => (
              <div key={j} className={fields && j < 2 ? "min-h-14 space-y-2 pt-1" : "flex min-h-9 items-center"}>
                <Bone className={fields && j > 1 ? "h-11 w-full rounded-md" : "h-4 w-3/4"} />
                {fields && j === 0 && <Bone className="h-3 w-1/2" />}
              </div>
            ))}
          </div>
          <div className="space-y-2 border-b border-line py-3 md:hidden">
            {times(fields ? 5 : 4, (j) => (
              <div key={j} className={`flex items-center justify-between gap-4 ${fields && j > 1 ? "min-h-11" : "min-h-5"}`}>
                <Bone className="h-4 w-20" />
                <Bone className={fields && j > 1 ? "h-11 w-24 rounded-md" : "h-4 w-28"} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </Loading>
  );
}

/** Bordered boxes of fields, as used by stock rows and the edit forms. */
export function FormsSkeleton({ count = 1, fields = 4 }) {
  return (
    <Loading className="space-y-3">
      {times(count, (i) => (
        <div key={i} className="rounded-xl border border-line p-4">
          <div className="grid gap-3 md:grid-cols-2">
            {times(fields, (j) => (
              <FieldBone key={j} />
            ))}
          </div>
          <Bone className="mt-4 h-11 w-32 rounded-md" />
        </div>
      ))}
    </Loading>
  );
}

export function ReportSkeleton() {
  return (
    <>
      <CardsSkeleton count={4} className="sm:grid-cols-2 xl:grid-cols-4" wideFirst={false} />
      <TableSkeleton rows={4} quiet />
    </>
  );
}

export function OrderDetailSkeleton() {
  return (
    <Loading className="space-y-4">
      <Title className="w-64 max-w-full" />
      <Bone className="h-4 w-80 max-w-full" />
      {times(3, (i) => (
        <div key={i} className="rounded-xl border border-line p-4">
          <Bone className="mb-3 h-5 w-32" />
          <Lines />
        </div>
      ))}
    </Loading>
  );
}

export function ProductFormSkeleton() {
  return (
    <div className="space-y-6">
      <Title className="w-64 max-w-full" />
      <Bone className="h-28 w-full rounded-xl" />
      <FormsSkeleton fields={6} />
      <Bone className="h-48 w-full rounded-xl" />
    </div>
  );
}

const listPage = (body) => (
  <>
    <Title className="mb-4 w-40" />
    <Bone className="mb-4 h-11 w-80 max-w-full rounded-md" />
    {body}
  </>
);

/** While the staff sign-in is checked: the page that this address will show. */
function AdminBody({ path }) {
  if (/^\/admin\/orders\/./.test(path)) return <OrderDetailSkeleton />;
  if (/^\/admin\/products\/./.test(path)) return <ProductFormSkeleton />;
  if (/^\/admin\/(orders|products)/.test(path)) return listPage(<TableSkeleton />);
  if (path.startsWith("/admin/inventory")) return listPage(<TableSkeleton fields />);
  const title = <Title className="mb-4 w-40" />;
  if (path.startsWith("/admin/reports")) {
    return (
      <>
        {title}
        <Bone className="mb-4 h-6 w-20" />
        <Bone className="mb-4 h-11 w-full max-w-md rounded-md" />
        <ReportSkeleton />
      </>
    );
  }
  if (path.startsWith("/admin/catalogue")) {
    return (
      <>
        {title}
        <Bone className="mb-4 h-4 w-96 max-w-full" />
        <div className="grid gap-4 lg:grid-cols-2">
          {times(2, (i) => (
            <div key={i} className="rounded-xl border border-line p-4">
              <Bone className="mb-3 h-6 w-32" />
              <RowsSkeleton />
            </div>
          ))}
        </div>
      </>
    );
  }
  if (path.startsWith("/admin/content")) {
    return (
      <>
        {title}
        <div className="mb-4 flex flex-wrap gap-2">
          {times(4, (i) => (
            <Bone key={i} className="h-11 w-32 rounded-md" />
          ))}
        </div>
        <FormsSkeleton fields={8} />
      </>
    );
  }
  if (path.startsWith("/admin/overview")) {
    return (
      <>
        {title}
        <CardsSkeleton />
      </>
    );
  }
  return (
    <>
      {title}
      <FormsSkeleton count={2} />
    </>
  );
}

export function AdminSkeleton({ path = "" }) {
  return (
    <div className="flex-1 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <div aria-hidden="true" data-skeleton="" className="flex items-center gap-3 border-b border-line bg-soft px-4 py-2 lg:hidden">
        <Bone className="size-6" />
        <Bone className="mr-auto h-5 w-24" />
        <Bone className="size-9 rounded-full" />
      </div>
      <div aria-hidden="true" data-skeleton="" className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-soft p-2 lg:flex">
        <Bone className="mx-3 my-3 h-5 w-24" />
        <div className="flex-1 space-y-1 pt-2">
          {times(8, (i) => (
            <div key={i} className="flex min-h-11 items-center gap-3 px-3">
              <Bone className="size-5" />
              <Bone className="h-4 w-28" />
            </div>
          ))}
        </div>
        <div className="flex min-h-12 items-center gap-3 px-2">
          <Bone className="size-9 rounded-full" />
          <Bone className="h-4 w-32" />
        </div>
      </div>
      <main className="mx-auto w-full max-w-6xl min-w-0 px-4 py-6 lg:px-8">
        <AdminBody path={path} />
      </main>
    </div>
  );
}
