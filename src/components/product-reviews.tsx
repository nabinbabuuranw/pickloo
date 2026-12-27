"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface Review {
  id: number;
  customer_name: string;
  rating: number;
  title: string;
  body: string;
  created_at: string;
}

/** Approved (moderated) reviews only; honest empty state otherwise. */
export function ProductReviews({ slug }: { slug: string }) {
  const [reviews, setReviews] = useState<Review[] | null>(null);
  useEffect(() => {
    fetch(`/api/reviews?product=${encodeURIComponent(slug)}`)
      .then(async (r) => {
        if (!r.ok) return setReviews([]);
        const data = await r.json();
        setReviews(data.reviews ?? []);
      })
      .catch(() => setReviews([]));
  }, [slug]);
  if (reviews && reviews.length > 0) {
    return (
      <ul className="mt-4 space-y-4">
        {reviews.map((r) => (
          <li key={r.id} className="bg-white rounded-[2rem] border border-line shadow-card p-6">
            <p className="font-bold">
              {r.title || "Review"}{" "}
              <span aria-label={`${r.rating} out of 5 stars`}>
                {"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}
              </span>
            </p>
            <p className="text-sm text-charcoal/60">
              {r.customer_name} · {new Date(r.created_at).toLocaleDateString("en-GB")}
            </p>
            <p className="mt-2 text-charcoal/80">{r.body}</p>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <div className="mt-4 bg-white rounded-[2rem] border border-line shadow-card p-8 text-center text-charcoal/65">
      <p>No verified reviews yet. Reviews from customers will appear here after moderation.</p>
      <p className="mt-3">
        <Link href="/account/reviews" className="font-semibold text-primary-dark underline">
          Write a review from your account
        </Link>
      </p>
    </div>
  );
}
