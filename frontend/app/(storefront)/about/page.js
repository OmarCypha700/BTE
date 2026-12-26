import { InfoPage, infoMetadata } from "@/features/content/InfoPage";

export const generateMetadata = () => infoMetadata("about", "About us");

export default function Page() {
  return <InfoPage slug="about" title="About us" />;
}
