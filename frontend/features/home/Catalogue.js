import { ButtonLink } from "@/components/ui/Button";
import { Section } from "@/components/ui/Section";
import { CategoryShortcuts, CategoryTiles } from "@/features/catalog/Categories";
import { ProductGrid } from "@/features/catalog/ProductCard";
import { apiGet } from "@/lib/api";

// Best sellers are hand-picked by staff until real sales data exists.
const sections = [
  { id: "featured", title: "Featured", query: "featured=1" },
  { id: "best-sellers", title: "Best sellers", query: "best_seller=1" },
  { id: "new-arrivals", title: "New arrivals", query: "sort=newest" },
];

export async function Categories() {
  const { data } = await apiGet("/catalog/categories/");
  if (!data?.length) return null;
  return (
    <>
      <CategoryShortcuts categories={data} />
      {/* On phones the shortcuts above already list the same categories. */}
      <div className="hidden sm:block">
        <Section id="popular" title="Popular categories" href="/shop">
          <CategoryTiles categories={data} />
        </Section>
      </div>
    </>
  );
}

export async function ProductSections() {
  const responses = await Promise.all(sections.map((section) => apiGet(`/catalog/products/?${section.query}`)));
  if (responses.some((response) => !response.data)) {
    return (
      <div role="alert" className="shell mt-10 text-center">
        <p className="font-semibold">We could not load products.</p>
        <ButtonLink href="/shop" className="mt-4">
          Go to the shop
        </ButtonLink>
      </div>
    );
  }
  return sections.map((section, index) => {
    const products = responses[index].data.results.slice(0, 4);
    return products.length > 0 ? (
      <Section key={section.id} id={section.id} title={section.title} href="/shop">
        <ProductGrid products={products} />
      </Section>
    ) : null;
  });
}
