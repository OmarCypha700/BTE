import { InfoPage, infoMetadata } from "@/features/content/InfoPage";

export const generateMetadata = () => infoMetadata("warranty", "Warranty");

export default function Page() {
  return <InfoPage slug="warranty" title="Warranty" />;
}
