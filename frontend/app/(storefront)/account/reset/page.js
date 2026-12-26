import { ResetView } from "@/features/account/ResetView";

export const metadata = { title: "Reset password", referrer: "no-referrer", robots: { index: false, follow: false } };

export default function Page() {
  return <ResetView />;
}
