import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SITE } from "@/lib/site";

const footer = readFileSync("src/components/footer.tsx", "utf8");

describe("public contact number", () => {
  it("is the Nepal shop number everywhere public", () => {
    expect(SITE.phoneDisplay).toBe("+977 9716311232");
    expect(SITE.phoneHref).toBe("tel:+9779716311232");
    expect(SITE.whatsappHref).toBe("https://wa.me/9779716311232");
  });

  it("footer never shows a foreign settings phone", () => {
    // Store-settings phone is only honoured when it is a +977 number;
    // otherwise the footer falls back to the shop number. The +48 alert
    // recipient stays in notification_recipients (admin only).
    expect(footer).toContain('settingsPhone?.startsWith("+977")');
    expect(footer).toContain("SITE.phoneDisplay");
    expect(footer).not.toContain("459080527");
    expect(footer).not.toContain("+48");
  });
});
