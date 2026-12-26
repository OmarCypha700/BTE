import { InfoPage, infoMetadata } from "@/features/content/InfoPage";

export const generateMetadata = () => infoMetadata("privacy", "Privacy");

export default function Page() {
  return <InfoPage slug="privacy" title="Privacy" />;
}
