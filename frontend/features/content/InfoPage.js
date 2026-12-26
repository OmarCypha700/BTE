import Link from "next/link";
import { Suspense } from "react";

import { Skeleton } from "@/components/ui/States";
import { apiGet } from "@/lib/api";
import { noIndex, pageMetadata } from "@/lib/seo.mjs";

const getPage = (slug) => apiGet(`/storefront/pages/${slug}/`);

export async function infoMetadata(slug, title) {
  const { data } = await getPage(slug);
  // A page without approved text must not be indexed.
  return pageMetadata(data?.title ?? title, `/${slug}`, `${data?.title ?? title}.`, data ? {} : { robots: noIndex });
}

async function Content({ slug, title }) {
  const { data, status } = await getPage(slug);
  if (!data) {
    return (
      <>
        <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
        <p className="mt-4 rounded-xl bg-soft p-6">
          {status === 404 ? "This information has not been published yet. " : "We could not load this page. Please try again. "}
          <Link href="/contact" className="font-semibold text-brand underline">
            Contact the store
          </Link>{" "}
          if you need it now.
        </p>
      </>
    );
  }
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold break-words sm:text-3xl">{data.title}</h1>
      {data.sections.map((section, index) =>
        slug === "faqs" ? (
          <details key={index} className="border-b border-line py-1">
            <summary className="flex min-h-11 cursor-pointer items-center font-semibold break-words">{section.heading}</summary>
            <p className="pb-3 break-words whitespace-pre-line text-muted">{section.text}</p>
          </details>
        ) : (
          <section key={index} className="mb-6">
            <h2 className="mb-2 text-lg font-semibold break-words">{section.heading}</h2>
            <p className="break-words whitespace-pre-line text-muted">{section.text}</p>
          </section>
        ),
      )}
    </>
  );
}

export function InfoPage(props) {
  return (
    <div className="shell max-w-3xl py-8">
      <Suspense fallback={<Skeleton className="h-64 rounded-xl" />}>
        <Content {...props} />
      </Suspense>
    </div>
  );
}
