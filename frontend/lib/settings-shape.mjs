// Safe values for the public store settings when the API is blank or unreachable.

const TEXT_FIELDS = [
  "store_name",
  "tagline",
  "description",
  "announcement",
  "phone",
  "whatsapp_number",
  "email",
  "address",
];

export function normaliseSettings(data) {
  const source = data && typeof data === "object" ? data : {};
  const settings = Object.fromEntries(
    TEXT_FIELDS.map((field) => [
      field,
      typeof source[field] === "string" ? source[field].trim() : "",
    ]),
  );
  // Goes into a <style> element and an image address, so only the exact shapes pass.
  const color = String(source.brand_color ?? "");
  settings.brand_color = /^#[0-9a-f]{6}$/i.test(color) ? color : "";
  const logo = String(source.logo_url ?? "");
  settings.logo_url = /^\/media\/[\w./-]+$/.test(logo) ? logo : "";
  settings.social_links = (Array.isArray(source.social_links) ? source.social_links : []).filter(
    (link) => link && typeof link.label === "string" && /^https?:\/\//i.test(link.url),
  );
  settings.approved_claims = Array.isArray(source.approved_claims) ? source.approved_claims : [];
  return settings;
}

/** wa.me needs digits only, in international format. Returns "" if unusable. */
export function whatsappUrl(number) {
  const digits = String(number ?? "").replace(/\D/g, "");
  const international = digits.startsWith("0") ? `233${digits.slice(1)}` : digits;
  return international.length >= 11 ? `https://wa.me/${international}` : "";
}
