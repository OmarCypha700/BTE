import { HeroArt } from "@/components/art/DeviceArt";
import { ButtonLink } from "@/components/ui/Button";

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="shell pt-3">
      <div className="grid items-center gap-4 overflow-hidden rounded-2xl bg-linear-to-br from-soft to-[#e8edf5] px-6 py-8 sm:px-10 md:grid-cols-[2fr_3fr] md:py-12 lg:px-16">
        <div>
          <h1 id="hero-title" className="font-display text-4xl leading-tight sm:text-5xl lg:text-6xl">
            Tech that <span className="text-brand">works</span> for your day
          </h1>
          <p className="mt-4 max-w-sm text-muted">
            Browse phones, laptops and tablets, compare the details and choose what suits you.
          </p>
          <ButtonLink href="/shop" className="mt-6 uppercase">
            Shop now
          </ButtonLink>
        </div>
        <HeroArt className="w-full" />
      </div>
    </section>
  );
}
