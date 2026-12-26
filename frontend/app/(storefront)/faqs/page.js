import { InfoPage, infoMetadata } from "@/features/content/InfoPage";

export const generateMetadata = () => infoMetadata("faqs", "FAQs");

export default function Page() {
  return <InfoPage slug="faqs" title="FAQs" />;
}
