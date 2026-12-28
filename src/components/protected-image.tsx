"use client";

import type { ComponentProps } from "react";
import { FadeImage } from "./motion/fade-image";

type ImageProps = ComponentProps<typeof FadeImage>;

/**
 * Product-photo copying deterrent (2026-12-28), used ONLY on product
 * card / gallery / quick-view images — never sitewide:
 * - draggable={false}: no drag-to-desktop / drag-to-tab saving.
 * - context menu suppressed on this image only (right-click "Save
 *   image as" / long-press save), plus -webkit-touch-callout: none.
 * - select-none so the image can't be selected/copied as a selection.
 * - transparent overlay with pointer-events-none: it never intercepts
 *   clicks, so the card's product link and the gallery's enlarge
 *   button keep working exactly as before (clicks land on the image
 *   and bubble to the link/button as usual).
 * Honest limit: this only stops casual saving. Anyone determined can
 * still fetch the image URL or screenshot it — the watermark on the
 * product photos is the layer that survives copying.
 */
export function ProtectedImage({ className = "", alt, ...props }: ImageProps) {
  return (
    <span
      className="absolute inset-0 block select-none [-webkit-touch-callout:none]"
      onContextMenu={(e) => e.preventDefault()}
    >
      <FadeImage
        {...props}
        alt={alt}
        draggable={false}
        className={`${className} select-none [-webkit-user-drag:none]`}
      />
      <span aria-hidden="true" className="pointer-events-none absolute inset-0" />
    </span>
  );
}
