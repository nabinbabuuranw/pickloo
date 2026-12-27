import Link from "next/link";
import { EmptyState, PageShell } from "@/components/ui";

export default function NotFound() {
  return (
    <PageShell title="Page Not Found">
      <EmptyState
        title="We couldn't find that page"
        message="The page may have moved, or the product is no longer listed."
        actionHref="/shop"
        actionLabel="Browse Products"
      />
      <p className="mt-4 text-center text-sm">
        <Link href="/" className="font-medium text-primary-dark hover:underline">← Back to home</Link>
      </p>
    </PageShell>
  );
}
