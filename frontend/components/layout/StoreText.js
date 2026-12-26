import { getStoreSettings, showPending } from "@/lib/settings";

export async function AnnouncementText() {
  const { announcement } = await getStoreSettings();
  return announcement || (showPending ? "Announcement pending owner input" : "");
}

export async function Wordmark() {
  const { store_name: name, tagline } = await getStoreSettings();
  return (
    <>
      <span className="block truncate text-sm font-bold uppercase sm:text-lg">{name || "Your store"}</span>
      <span className="block truncate text-[10px] tracking-wider text-muted uppercase">
        {tagline || (showPending && !name ? "Name pending" : "")}
      </span>
    </>
  );
}
