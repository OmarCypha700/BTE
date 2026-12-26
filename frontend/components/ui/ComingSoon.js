import { ButtonLink } from "./Button";
import { EmptyState } from "./States";

export function ComingSoon({ title, children = "This page is still being built." }) {
  return (
    <div className="shell py-10">
      <EmptyState title={title} action={<ButtonLink href="/">Back to home</ButtonLink>}>
        <p>{children}</p>
      </EmptyState>
    </div>
  );
}
