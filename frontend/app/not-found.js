import { SiteShell } from "@/components/layout/SiteShell";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <SiteShell>
      <div className="shell py-10">
        <EmptyState title="Page not found" action={<ButtonLink href="/">Back to home</ButtonLink>}>
          <p>The page you asked for does not exist.</p>
        </EmptyState>
      </div>
    </SiteShell>
  );
}
