"use client";

import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";

export default function Error({ retry }) {
  return (
    <div className="shell py-10">
      <EmptyState title="Something went wrong" action={<Button onClick={() => retry()}>Try again</Button>}>
        <p>We could not load this page.</p>
      </EmptyState>
    </div>
  );
}
