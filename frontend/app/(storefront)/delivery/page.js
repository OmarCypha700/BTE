import { InfoPage, infoMetadata } from "@/features/content/InfoPage";

export const generateMetadata = () => infoMetadata("delivery", "Delivery");

export default function Page() {
  return <InfoPage slug="delivery" title="Delivery" />;
}
