import Image from "next/image";
import Link from "next/link";

import { DeviceArt } from "@/components/art/DeviceArt";

import { artKind } from "./ProductCard";

const ownPage = ["phones", "laptops", "tablets"];
const categoryHref = (slug) => (ownPage.includes(slug) ? `/${slug}` : `/shop?category=${slug}`);

/** The uploaded picture, or a drawing while there is none. The name beside it is the text. */
function CategoryPicture({ category, className }) {
  if (!category.image_url) return <DeviceArt kind={artKind(category.slug)} className={className} />;
  return <Image src={category.image_url} alt="" width={400} height={320} unoptimized className={`object-contain ${className}`} />;
}

export function CategoryShortcuts({ categories }) {
  return (
    <nav aria-label="Category shortcuts" className="shell mt-6">
      <ul className="grid grid-cols-3 gap-2 sm:gap-4">
        {categories.map((category) => (
          <li key={category.slug}>
            <Link href={categoryHref(category.slug)} className="flex min-h-11 flex-col items-center justify-center gap-1 rounded-lg bg-soft p-2 text-center text-xs font-bold uppercase hover:bg-blue-50 sm:text-sm">
              {/* Pictures on phones only: wider screens show the large tiles right below. */}
              <CategoryPicture category={category} className="h-12 w-16 sm:hidden" />
              {category.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function CategoryTiles({ categories }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-3 sm:gap-4">
      {categories.map((category) => (
        <li key={category.slug}>
          <Link href={categoryHref(category.slug)} className="block rounded-xl bg-soft p-5 text-center hover:bg-blue-50">
            <CategoryPicture category={category} className="mx-auto aspect-[5/4] w-full max-w-56" />
            <span className="mt-2 block text-sm font-bold uppercase">{category.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
