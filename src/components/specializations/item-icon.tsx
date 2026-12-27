"use client";

import { useState } from "react";
import Image from "next/image";
import { Package } from "lucide-react";
import { cn } from "@/lib/utils";

/** Item art from the public Albion Online render service. Decorative, so the alt text is empty. */
export function ItemIcon({
  item,
  size = 40,
  className,
}: {
  item: string | null;
  size?: number;
  className?: string;
}) {
  // Keyed by item so a new item gets a fresh chance to load after an earlier one failed.
  return <IconBox key={item ?? ""} item={item} size={size} className={className} />;
}

function IconBox({ item, size, className }: { item: string | null; size: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  const box = cn("shrink-0 rounded-md bg-muted/60 ring-1 ring-border", className);
  if (!item || failed) {
    return (
      <span className={cn(box, "flex items-center justify-center text-muted-foreground")} style={{ width: size, height: size }}>
        <Package className="size-4" aria-hidden="true" />
      </span>
    );
  }
  return (
    <Image
      src={`https://render.albiononline.com/v1/item/${encodeURIComponent(item)}.png?size=64`}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      unoptimized
      onError={() => setFailed(true)}
      className={box}
    />
  );
}
