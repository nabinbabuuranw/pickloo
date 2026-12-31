"use client";
import { RealReviewsPage } from "@/components/admin-real";
import { useBackend } from "@/components/use-backend";
import { useState } from "react";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnGhost, Card, DashboardShell, PermissionGate } from "@/components/dashboard";
import { statusTone } from "@/components/order-ui";
import { inputClass } from "@/components/ui";
import { getProductById } from "@/lib/products";
import { withAudit, type DemoReview } from "@/lib/demo-db";
import { PanelSkeleton } from "@/components/delayed-skeleton";

function DemoAdminReviewsPage() {
  const { db, role, update } = useDemo();
  const [filter, setFilter] = useState("all");
  const reviews = db.reviews.filter((r) => filter === "all" || r.status === filter);
  function moderate(review: DemoReview, status: DemoReview["status"]) {
    update((d) => {
      const r = d.reviews.find((x) => x.id === review.id); if (r) r.status = status;
      withAudit(d, role, "review.moderate", `${review.id} → ${status} (demo)`);
    });
  }
  return (
    <DashboardShell kind="admin" title="Review Moderation (demo)">
      <PermissionGate permission="reviews:moderate">
        <Card>
          <p className="text-sm text-charcoal/65 mb-4">All reviews here are demo/seed. Approving does <strong>not</strong> publish
          anything on the storefront — verified-review publishing waits for real orders + Supabase.</p>
          <label className="block max-w-xs text-sm font-semibold mb-4">Filter
            <select aria-label="Filter reviews" className={`${inputClass} mt-1.5`} value={filter}
              onChange={(e) => setFilter(e.target.value)}>
              <option value="all">All</option><option value="pending">Pending</option>
              <option value="approved">Approved</option><option value="rejected">Rejected</option>
            </select></label>
          {reviews.length === 0 ? <p className="text-charcoal/65 py-6 text-center">No demo reviews with this status.</p> : (
            <ul className="space-y-3">{reviews.map((r) => (
              <li key={r.id} className="border border-charcoal/10 rounded-2xl p-4">
                <div className="flex flex-wrap gap-2 items-center">
                  <p className="font-bold">{r.title}</p>
                  <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                  <span aria-label={`${r.rating} of 5 stars (demo)`}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span>
                </div>
                <p className="text-sm text-charcoal/65">{r.customerName} · {getProductById(r.productId)?.name ?? r.productId} · {new Date(r.createdAt).toLocaleDateString("en-GB")}</p>
                <p className="text-sm mt-1.5">{r.body}</p>
                <div className="flex gap-2 mt-3">
                  <button className={btnGhost} disabled={r.status === "approved"} onClick={() => moderate(r, "approved")}>Approve (demo)</button>
                  <button className={btnGhost} disabled={r.status === "rejected"} onClick={() => moderate(r, "rejected")}>Reject</button>
                  <button className={btnGhost} disabled={r.status === "pending"} onClick={() => moderate(r, "pending")}>Back to pending</button>
                </div>
              </li>))}</ul>
          )}
        </Card>
      </PermissionGate>
    </DashboardShell>
  );
}

export default function AdminReviewsPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="admin" title="Admin"><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealReviewsPage /> : <DemoAdminReviewsPage />;
}
