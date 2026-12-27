"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";
import { useReducedMotion } from "motion/react";
import { MOTION } from "@/lib/motion";

/**
 * Product image load fade: opacity 0.98 -> 1 on load. The image keeps
 * its `fill` box throughout, so there is no CLS; starting near-opaque
 * avoids a flash if the image is already cached. Reduced motion (or
 * the CSS media query) makes it instant.
 */
export function FadeImage({ className = "", style, onLoad, ...props }: ImageProps) {
  const reduced = useReducedMotion();
  const [loaded, setLoaded] = useState(false);
  return (
    <Image
      {...props}
      className={className}
      onLoad={(e) => {
        setLoaded(true);
        onLoad?.(e);
      }}
      style={{
        ...style,
        opacity: loaded || reduced ? 1 : MOTION.imageFadeFromOpacity,
        transition: reduced
          ? undefined
          : // Keep transform in the list so card image hover-scale still eases.
            `opacity ${MOTION.imageFadeDurationS * 1000}ms ease-out, transform 300ms ease-out`,
      }}
    />
  );
}
