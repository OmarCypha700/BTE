import { getStoreSettings } from "@/lib/settings";

/** The staff's brand colour over the built-in one. Renders nothing when none is set. */
export async function BrandColor() {
  const { brand_color: color } = await getStoreSettings();
  if (!color) return null;
  return <style>{`:root{--color-brand:${color};--color-brand-dark:color-mix(in srgb,${color} 78%,black)}`}</style>;
}
