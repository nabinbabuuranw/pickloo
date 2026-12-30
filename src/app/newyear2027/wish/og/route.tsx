import { ImageResponse } from "next/og";
import { NEW_YEAR } from "@/lib/new-year";
import { parseWish, wishPageOpen, WISH_PALETTE } from "@/lib/wish";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const wish = parseWish(Object.fromEntries(searchParams.entries()));
  const p = WISH_PALETTE[wish.theme];
  const open = wishPageOpen();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: p.bg,
          color: p.ink,
          padding: "60px 72px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ display: "flex", fontSize: 30, fontWeight: 700, letterSpacing: 2 }}>PICKLOO</div>
          <div style={{ display: "flex", width: 56, height: 2, backgroundColor: p.rule }} />
          <div style={{ display: "flex", fontSize: 24, opacity: 0.8 }}>Inaruwa, Sunsari · Nepal</div>
        </div>

        {open ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ display: "flex", fontSize: 26, letterSpacing: 4, textTransform: "uppercase", color: p.accent }}>
              Dear {wish.to},
            </div>
            <div style={{ display: "flex", fontSize: 74, lineHeight: 1.05, letterSpacing: -1, fontWeight: 700 }}>
              Happy New Year {NEW_YEAR.label}
            </div>
            <div style={{ display: "flex", fontSize: 28, opacity: 0.85, maxWidth: 980 }}>{wish.message}</div>
            <div style={{ display: "flex", fontSize: 26, color: p.accent }}>A wish from {wish.from}</div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ display: "flex", fontSize: 64, fontWeight: 700, lineHeight: 1.1 }}>This wish has been put away.</div>
            <div style={{ display: "flex", fontSize: 28, opacity: 0.8 }}>New Year {NEW_YEAR.label} has passed. The jars are still here.</div>
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, opacity: 0.75 }}>
          <div style={{ display: "flex" }}>pickloo.vercel.app</div>
          <div style={{ display: "flex" }}>Cash on delivery across Nepal</div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        // The URL carries the params, so the CDN caches one image per shared link.
        "cache-control": "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800",
      },
    },
  );
}
