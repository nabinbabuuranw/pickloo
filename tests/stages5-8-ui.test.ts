import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { availabilityAnswer, buildFaqs, FAQS } from "@/lib/faqs";

const read = (p: string) => readFileSync(p, "utf8");
const answer = (faqs: ReturnType<typeof buildFaqs>, q: string) =>
  faqs.find((f) => f.question.includes(q))?.answer ?? "";

describe("FAQ/homepage copy derives from the catalogue (stage 7)", () => {
  const catalogue = [
    { name: "Small", weightGrams: 200, pricePaisa: 30000, stock: 5 },
    { name: "Big", weightGrams: 900, pricePaisa: 123400, stock: 0, allowPreorder: true },
  ];

  it("sizes and prices come from the products passed in, sorted by weight", () => {
    const faqs = buildFaqs([...catalogue].reverse());
    expect(answer(faqs, "sizes")).toContain("200 gm (Small) and 900 gm (Big)");
    expect(answer(faqs, "cost")).toContain("Rs. 300 (200 gm) and Rs. 1,234 (900 gm)");
    expect(answer(faqs, "cost")).not.toContain("475");
  });

  it("availability: tracked stock stated, pre-order only when enabled", () => {
    const faqs = buildFaqs(catalogue);
    expect(answer(faqs, "order on this website")).toContain("Small 200 gm: in stock");
    expect(answer(faqs, "order on this website")).toContain("Big 900 gm: sold out, pre-order open");
    expect(availabilityAnswer([{ name: "Big", weightGrams: 900, pricePaisa: 1, stock: 0 }]))
      .toContain("sold out");
    expect(availabilityAnswer([{ name: "Big", weightGrams: 900, pricePaisa: 1, stock: 0 }]))
      .not.toContain("pre-order");
  });

  it("unknown stock makes no availability claim; empty catalogue is honest", () => {
    expect(availabilityAnswer([{ name: "X", weightGrams: 1, pricePaisa: 1, stock: null }]))
      .toContain("confirmed when you order");
    expect(availabilityAnswer([])).toContain("No jars are listed");
    const faqs = buildFaqs([]);
    expect(answer(faqs, "sizes")).toContain("No jar sizes are listed");
    expect(answer(faqs, "cost")).not.toMatch(/Rs\. \d/);
  });

  it("static FAQS carry no hardcoded price/size claims", () => {
    const all = FAQS.map((f) => f.answer).join(" ");
    expect(all).not.toMatch(/Rs\. \d|250 gm|500 gm|1000 gm/);
  });

  it("faq page + homepage build copy from getCatalogue, not literals", () => {
    const faq = read("src/app/faq/page.tsx");
    expect(faq).toContain("buildFaqs(catalogue.products)");
    expect(faq).toContain('getPublishedContent("faq")');
    expect(faq).not.toContain("FAQS");
    const home = read("src/app/page.tsx");
    expect(home).toContain("buildFaqs(PRODUCTS)");
    expect(home).toContain("generateMetadata");
    expect(home).not.toMatch(/250 gm|500 gm|1000 gm|Three jar|3 jars|Rs\. 475/);
  });
});

describe("admin product editor: mobile + confirm dialogs (stage 5)", () => {
  const real = read("src/components/admin-real.tsx");

  it("archive/restore/price all go through the confirm dialog", () => {
    expect(real).toContain("AdminConfirmDialog");
    expect(real).toContain('kind: "archive"');
    expect(real).toContain('kind: "restore"');
    expect(real).toContain('kind: "price"');
    expect(real).toContain("requestPriceChange");
    // No direct archive-on-click left in the product editor.
    expect(real).not.toContain(
      'onClick={() => adminSend("DELETE", `/api/admin/products/');
    expect(real).toContain("Keep current price");
    expect(real).toContain("large change");
  });

  it("dialog is a native modal with the safe choice autofocused", () => {
    expect(real).toContain("showModal()");
    expect(real).toContain("autoFocus");
    expect(real).toContain('aria-labelledby="admin-confirm-title"');
    expect(real).toContain("w-[calc(100%-2rem)]");
  });

  it("mobile editor: search/filter, 2-col fields, numeric keyboards, big targets", () => {
    expect(real).toContain('type="search"');
    expect(real).toContain("statusFilter");
    expect(real).toContain("grid grid-cols-2 gap-3 lg:grid-cols-4");
    expect(real).toContain('inputMode="decimal"');
    expect(real).toContain('inputMode="numeric"');
    expect(real).toContain("text-base sm:text-sm");
    expect(real).toContain("Review price change");
    expect(real).toContain("priceDrafts");
  });
});

describe("refund restock checkbox (stage 6)", () => {
  const modules = read("src/components/admin-modules.tsx");

  it("defaults OFF and is sent in the payload", () => {
    expect(modules).toContain("restockItems: false");
    expect(modules).toContain("restockItems: form.restockItems");
    expect(modules).toContain("Restock returned items to inventory");
    expect(modules).toContain("Off by default");
    expect(modules).toContain("checked={form.restockItems}");
  });

  it("never claims a restock the server did not confirm", () => {
    expect(modules).toContain("restockConfirmed");
    expect(modules).toContain("did not confirm a restock");
    expect(modules).toContain("Stock was not changed");
  });
});

describe("history/audit + health/readiness surfacing (stage 8)", () => {
  const real = read("src/components/admin-real.tsx");
  const modules = read("src/components/admin-modules.tsx");
  const launch = read("src/app/(clerk)/admin/launch/page.tsx");

  it("health/readiness card reads both APIs and links onward", () => {
    expect(real).toContain("AdminHealthReadinessCard");
    expect(real).toContain('fetch("/api/health")');
    expect(real).toContain('fetch("/api/admin/readiness")');
    expect(real).toContain('href="/admin/launch-readiness"');
    expect(real).toContain('href="/admin/audit-logs"');
    expect(real).toContain("serving the code fallback");
    expect(real).toContain("waking up — not a fault");
  });

  it("surfaced on overview, audit, settings and launch pages", () => {
    // Overview (RealStatsPage) + audit page render the card in admin-real.
    expect(real.match(/<AdminHealthReadinessCard \/>/g)?.length).toBeGreaterThanOrEqual(2);
    expect(modules).toContain("<AdminHealthReadinessCard />");
    expect(launch).toContain("<AdminHealthReadinessCard />");
    expect(launch).toContain('href="/admin/audit-logs"');
  });

  it("history deep links pre-fill audit filters", () => {
    expect(real).toContain("/admin/audit-logs?entity=product&period=all&search=");
    expect(real).toContain("window.location.search");
    expect(modules).toContain("/admin/audit-logs?action=refund&period=all");
  });
});
