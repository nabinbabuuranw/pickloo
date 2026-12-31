"use client";
import { useState, type FormEvent } from "react";
import { useDemo } from "@/components/demo-provider";
import { Badge, btnPrimary, Card, DashboardShell } from "@/components/dashboard";
import { statusTone } from "@/components/order-ui";
import { Field, inputClass } from "@/components/ui";
import { PRODUCTS, getProductById } from "@/lib/products";
import { uid } from "@/lib/demo-db";
import { useBackend } from "@/components/use-backend";
import { PanelSkeleton } from "@/components/delayed-skeleton";

function DemoReviewsPage() {
  const { db, update } = useDemo();
  const [productId, setProductId] = useState(PRODUCTS[0].id);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState("");
  const mine = db.reviews.filter((r) => r.customerId === db.profile.id);
  function submit(e: FormEvent) {
    e.preventDefault();
    if (title.trim().length < 3 || body.trim().length < 10)
      return setMsg("Add a title (3+ characters) and review (10+ characters).");
    update((d) => { d.reviews.unshift({ id: uid("rev"), customerId: d.profile.id,
      customerName: d.profile.fullName, productId, rating, title: title.trim(), body: body.trim(),
      status: "pending", createdAt: new Date().toISOString() }); });
    setTitle(""); setBody(""); setMsg("Demo review saved as pending moderation. It is NOT published on the storefront.");
  }
  return (
    <DashboardShell kind="account" title="My Reviews (demo)">
      <div className="grid gap-6 xl:grid-cols-2 items-start">
        <Card title="Write a demo review">
          <p className="text-sm text-charcoal/65 mb-4">No verified reviews exist yet, so nothing here is published publicly. Demo reviews go to admin moderation first.</p>
          <form onSubmit={submit} className="space-y-4" noValidate>
            <Field label="Product" htmlFor="product"><select id="product" className={inputClass} value={productId}
              onChange={(e) => setProductId(e.target.value)}>
              {PRODUCTS.map((p) => <option key={p.id} value={p.id}>{p.name} {p.weightGrams} gm</option>)}</select></Field>
            <Field label="Rating (demo)" htmlFor="rating"><select id="rating" className={inputClass} value={rating}
              onChange={(e) => setRating(Number(e.target.value))}>
              {[5,4,3,2,1].map((r) => <option key={r} value={r}>{r} star{r > 1 ? "s" : ""}</option>)}</select></Field>
            <Field label="Title" htmlFor="title"><input id="title" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
            <Field label="Review" htmlFor="body"><textarea id="body" rows={4} className={inputClass} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
            <div className="flex gap-3 items-center"><button className={btnPrimary} type="submit">Submit for moderation</button>
              {msg && <p role="status" className="text-sm text-charcoal/70">{msg}</p>}</div>
          </form>
        </Card>
        <Card title="Your demo reviews">
          {mine.length === 0 ? <p className="text-charcoal/65">No demo reviews yet.</p> : (
            <ul className="space-y-3">{mine.map((r) => (
              <li key={r.id} className="border border-line rounded-2xl p-4">
                <div className="flex gap-2 items-center flex-wrap"><p className="font-bold">{r.title}</p>
                  <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                  <span className="text-sm" aria-label={`${r.rating} out of 5 stars (demo)`}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</span></div>
                <p className="text-sm text-charcoal/65">{getProductById(r.productId)?.name ?? r.productId}</p>
                <p className="text-sm mt-1.5">{r.body}</p>
              </li>))}</ul>
          )}
        </Card>
      </div>
    </DashboardShell>
  );
}

function RealReviewsPage() {
  const [productId, setProductId] = useState(PRODUCTS[0].id);
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (body.trim().length < 5)
      return setMsg("Write a review (5+ characters).");
    const res = await fetch("/api/reviews", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productSlug: productId, rating, title, body }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg(data.error ?? "Could not submit the review.");
    setTitle(""); setBody("");
    setMsg("Review submitted — it will appear on the product page after moderation.");
  }
  return (
    <DashboardShell kind="account" title="My Reviews" real>
      <Card title="Write a review">
        <p className="text-sm text-charcoal/65 mb-4">Reviews are moderated before publishing — only genuine customer reviews are shown.</p>
        <form onSubmit={submit} className="space-y-4 max-w-2xl" noValidate>
          <Field label="Product" htmlFor="product"><select id="product" className={inputClass} value={productId}
            onChange={(e) => setProductId(e.target.value)}>
            {PRODUCTS.map((p) => <option key={p.id} value={p.id}>{p.name} {p.weightGrams} gm</option>)}</select></Field>
          <Field label="Rating" htmlFor="rating"><select id="rating" className={inputClass} value={rating}
            onChange={(e) => setRating(Number(e.target.value))}>
            {[5,4,3,2,1].map((r) => <option key={r} value={r}>{r} star{r > 1 ? "s" : ""}</option>)}</select></Field>
          <Field label="Title" htmlFor="title"><input id="title" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          <Field label="Review" htmlFor="body"><textarea id="body" rows={4} className={inputClass} value={body} onChange={(e) => setBody(e.target.value)} /></Field>
          <div className="flex gap-3 items-center"><button className={btnPrimary} type="submit">Submit for moderation</button>
            {msg && <p role="status" className="text-sm text-charcoal/70">{msg}</p>}</div>
        </form>
      </Card>
    </DashboardShell>
  );
}

export default function ReviewsPage() {
  const backend = useBackend();
  if (backend.loading)
    return <DashboardShell kind="account" title="My Reviews"><Card><PanelSkeleton /></Card></DashboardShell>;
  return backend.dbConfigured ? <RealReviewsPage /> : <DemoReviewsPage />;
}
