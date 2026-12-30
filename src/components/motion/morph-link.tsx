"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { activateProductMorph } from "./product-morph";

/**
 * A product link whose photo morphs into the product page's big photo.
 * The morph name is committed first, then navigation starts, so React
 * sees the named photo on the old page and the gallery on the new one.
 * Modifier clicks and reduced motion keep plain Link behaviour.
 */
export function MorphLink({
  slug,
  href,
  onClick,
  ...props
}: ComponentProps<typeof Link> & { slug: string }) {
  const router = useRouter();
  return (
    <Link
      {...props}
      // Full prefetch: the morph only pairs when the destination renders
      // in the navigation commit; a partial prefetch commits the loading
      // skeleton first and the pair never forms.
      prefetch={true}
      href={href}
      onClick={(event) => {
        onClick?.(event);
        if (
          event.defaultPrevented ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          event.button !== 0
        ) {
          return;
        }
        if (activateProductMorph(event, slug)) {
          event.preventDefault();
          router.push(String(href));
        }
      }}
    />
  );
}
