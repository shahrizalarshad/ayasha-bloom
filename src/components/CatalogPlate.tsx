import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/lib/catalog";

/** Catalogue prices read like a magazine: RM100, RM119.50. */
export function rm(n: number): string {
  const v = Number(n);
  return `RM${v % 1 === 0 ? v.toFixed(0) : v.toFixed(2)}`;
}

/** Poster plate: rose block behind, framed photo, vertical wine band with a short word. */
export function CatalogPlate({
  product,
  img,
  band,
  href,
  priority,
  size,
  sizes,
}: {
  product: Product | null;
  img: string | null;
  band: string;
  href?: string;
  priority?: boolean;
  size?: string;
  /** Override next/image sizes (product page plate is wider). */
  sizes?: string;
}) {
  const inner = (
    <>
      <span className="m-block" aria-hidden="true" />
      <span className="m-band" aria-hidden="true">
        <span>{band}</span>
        <PeonyIcon />
      </span>
      <span className="m-frame">
        <span className="m-frame-inner block">
          {img && product ? (
            <Image
              src={img}
              alt={product.name}
              fill
              priority={priority}
              sizes={sizes ?? "(min-width: 821px) 420px, 76vw"}
            />
          ) : null}
          {size && <span className="m-size">≈ {size}</span>}
        </span>
      </span>
    </>
  );
  return href ? (
    <Link href={href} className="m-plate" tabIndex={-1} aria-hidden="true">
      {inner}
    </Link>
  ) : (
    <div className="m-plate">{inner}</div>
  );
}

function PeonyIcon() {
  return (
    <svg viewBox="0 0 60 60" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
      <path d="M30 34c-9 0-15-5-15-12 4 2 7 1 9-2-1 5 2 8 6 8s7-3 6-8c2 3 5 4 9 2 0 7-6 12-15 12z" />
      <path d="M22 22c0-6 4-10 8-10s8 4 8 10M26 18c1-3 2-4 4-4s3 1 4 4" />
      <path d="M30 34v20M30 44c-5-1-8-4-9-8M30 48c5-1 8-4 9-8" />
    </svg>
  );
}
