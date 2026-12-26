import { AccountView } from "@/features/account/AccountView";

export const metadata = { title: "Account", robots: { index: false, follow: false } };

export default function Page() {
  return <AccountView />;
}
