"use client";
import { useEffect, useState } from "react";
import { Card } from "@/components/dashboard";

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Questions the support assistant handed off — the FAQ backlog. Admin-only API. */
export function AssistantGaps() {
  const [data, setData] = useState<any>(null);
  useEffect(() => {
    fetch("/api/admin/support-gaps").then((r) => r.json()).then(setData).catch(() => {});
  }, []);
  if (!data || !Array.isArray(data.gaps)) return null;
  const today = data.usage?.[0];
  return (
    <Card title="Support assistant: questions it could not answer">
      <p className="text-sm text-charcoal/65">
        {today ? `${today.requests} message(s) today, ${Number(today.input_chars) + Number(today.output_chars)} characters sent and received.` : "No chat messages yet."}
      </p>
      {data.gaps.length === 0
        ? <p className="mt-3 text-sm text-charcoal/65">Nothing handed off yet. This list fills up as customers ask questions the assistant cannot answer, and each line is a candidate FAQ entry.</p>
        : <ul className="mt-3 space-y-2 text-sm">{data.gaps.map((g: any, i: number) => (
            <li key={i} className="flex flex-wrap justify-between gap-2 border-b border-line pb-2">
              <span>{g.question}</span>
              <span className="text-charcoal/55">{g.reason} · asked {g.asked}x</span>
            </li>))}</ul>}
    </Card>
  );
}
