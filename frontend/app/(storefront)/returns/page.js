import { InfoPage, infoMetadata } from "@/features/content/InfoPage";

export const generateMetadata = () => infoMetadata("returns", "Returns");

export default function Page() {
  return <InfoPage slug="returns" title="Returns" />;
}
