"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";

interface VerifiedPlacePhotoProps {
  imageUrl?: string | null;
  imageAttribution?: string | null;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
}

/**
 * Renders a verified Wikimedia Commons / Wikipedia photograph with graceful hide-on-error
 * (zero broken-image icons offline, zero generic stock placeholders, zero paid image proxy).
 */
export function VerifiedPlacePhoto({
  imageUrl,
  imageAttribution,
  alt,
  className = "",
  loading = "lazy",
}: VerifiedPlacePhotoProps) {
  const [failed, setFailed] = useState(false);

  if (!imageUrl || failed) return null;

  return (
    <figure className={`overflow-hidden ${className}`}>
      <div className="overflow-hidden rounded-xl bg-[var(--vitrip-surface-subtle)]">
        <img
          src={imageUrl}
          alt={alt}
          loading={loading}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-44 w-full object-cover sm:h-48"
        />
      </div>
      {imageAttribution ? (
        <figcaption className="mt-1.5 text-xs text-[var(--vitrip-muted)]">
          Foto: {imageAttribution}
        </figcaption>
      ) : null}
    </figure>
  );
}
