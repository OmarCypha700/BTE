import Image from "next/image";

import { getStoreSettings, showPending } from "@/lib/settings";

export async function AnnouncementText() {
  const { announcement } = await getStoreSettings();
  return announcement || (showPending ? "Announcement pending owner input" : "");
}

export async function Wordmark() {
  const { store_name: name, tagline, logo_url: logo } = await getStoreSettings();
  if (logo) {
    return (
      <Image src={logo} alt={name || "Home"} width={160} height={40} unoptimized className="h-9 w-auto max-w-full object-contain object-left lg:h-11" />
    );
  }
  return (
    <>
      <span className="line-clamp-3 text-xs leading-tight min-[24rem]:text-sm font-bold break-words uppercase sm:text-lg sm:leading-tight">{name || "Your store"}</span>
      <span className="block truncate text-[11px] text-muted">
        {tagline || (showPending && !name ? "Name pending" : "")}
      </span>
    </>
  );
}
