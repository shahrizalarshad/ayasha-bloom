/**
 * Komponen identiti jenama rasmi Ayasha Blooms — Variasi 4 (Storybook Brick Garden).
 * Serasi digunakan dalam Server Component dan Client Component.
 */

function BrickFlowerGlyph({ prefix }: { prefix: string }) {
  return (
    <>
      <g transform="rotate(45 32 32)">
        <rect x="26" y="6.5" width="12" height="20" rx="6" fill={`url(#${prefix}-petal)`} stroke="#C9648B" strokeWidth="0.9" />
        <circle cx="32" cy="13" r="2.6" fill="#FAD2E1" stroke="#CF6C92" strokeWidth="0.65" />
        <rect x="26" y="37.5" width="12" height="20" rx="6" fill={`url(#${prefix}-petal)`} stroke="#C9648B" strokeWidth="0.9" />
        <circle cx="32" cy="51" r="2.6" fill="#FAD2E1" stroke="#CF6C92" strokeWidth="0.65" />
        <rect x="6.5" y="26" width="20" height="12" rx="6" fill={`url(#${prefix}-petal)`} stroke="#C9648B" strokeWidth="0.9" />
        <circle cx="13" cy="32" r="2.6" fill="#FAD2E1" stroke="#CF6C92" strokeWidth="0.65" />
        <rect x="37.5" y="26" width="20" height="12" rx="6" fill={`url(#${prefix}-petal)`} stroke="#C9648B" strokeWidth="0.9" />
        <circle cx="51" cy="32" r="2.6" fill="#FAD2E1" stroke="#CF6C92" strokeWidth="0.65" />
      </g>
      <g>
        <rect x="25.5" y="5" width="13" height="21" rx="6.5" fill={`url(#${prefix}-petal)`} stroke="#C9648B" strokeWidth="0.9" />
        <circle cx="32" cy="12" r="2.8" fill="#FAD2E1" stroke="#CF6C92" strokeWidth="0.65" />
        <rect x="25.5" y="38" width="13" height="21" rx="6.5" fill={`url(#${prefix}-petal)`} stroke="#C9648B" strokeWidth="0.9" />
        <circle cx="32" cy="52" r="2.8" fill="#FAD2E1" stroke="#CF6C92" strokeWidth="0.65" />
        <rect x="5" y="25.5" width="21" height="13" rx="6.5" fill={`url(#${prefix}-petal)`} stroke="#C9648B" strokeWidth="0.9" />
        <circle cx="12" cy="32" r="2.8" fill="#FAD2E1" stroke="#CF6C92" strokeWidth="0.65" />
        <rect x="38" y="25.5" width="21" height="13" rx="6.5" fill={`url(#${prefix}-petal)`} stroke="#C9648B" strokeWidth="0.9" />
        <circle cx="52" cy="32" r="2.8" fill="#FAD2E1" stroke="#CF6C92" strokeWidth="0.65" />
      </g>
      <circle cx="32" cy="32" r="9.4" fill={`url(#${prefix}-gold)`} stroke="#B8831E" strokeWidth="1" />
      <circle cx="32" cy="32" r="6.2" fill="none" stroke="#FAE3A1" strokeWidth="0.9" opacity="0.85" />
      <circle cx="29.6" cy="29.4" r="1.8" fill="#FFF8E2" opacity="0.8" />
    </>
  );
}

export function BrandBadge({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={`shrink-0 ${className}`} aria-hidden="true">
      <defs>
        <radialGradient id="ab4b-bg" cx="32%" cy="22%" r="82%">
          <stop offset="0%" stopColor="#9A245A" />
          <stop offset="60%" stopColor="#881D4E" />
          <stop offset="100%" stopColor="#611237" />
        </radialGradient>
        <radialGradient id="ab4b-petal" cx="38%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#F7C0D4" />
          <stop offset="68%" stopColor="#EA8FB0" />
          <stop offset="100%" stopColor="#D46F95" />
        </radialGradient>
        <radialGradient id="ab4b-gold" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#F7DA88" />
          <stop offset="65%" stopColor="#E5B74B" />
          <stop offset="100%" stopColor="#C5922A" />
        </radialGradient>
      </defs>
      {/* App icon variation 6: blush tile with plum frame (matches favicon) */}
      <rect x="2" y="2" width="60" height="60" rx="15" fill="#FBEAF0" stroke="#881D4E" strokeWidth="4" />
      <g transform="translate(32 32) scale(0.8) translate(-32 -32)">
        <BrickFlowerGlyph prefix="ab4b" />
      </g>
    </svg>
  );
}

export function BrandEmblem({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={`shrink-0 ${className}`} aria-hidden="true">
      <defs>
        <radialGradient id="ab4e-petal" cx="38%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#F6B8CF" />
          <stop offset="68%" stopColor="#EA8FB0" />
          <stop offset="100%" stopColor="#D46F95" />
        </radialGradient>
        <radialGradient id="ab4e-gold" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#F7DA88" />
          <stop offset="65%" stopColor="#E5B74B" />
          <stop offset="100%" stopColor="#C5922A" />
        </radialGradient>
      </defs>
      <BrickFlowerGlyph prefix="ab4e" />
    </svg>
  );
}

/** Mini honey-gold 4-stud brick pill carrying "BLOOMS" — Variasi 4 signature. */
export function BloomsBrickPill({ size = "sm" }: { size?: "xs" | "sm" }) {
  const isXs = size === "xs";
  return (
    <span className="relative inline-flex flex-col items-center leading-none">
      <span className={`flex items-end ${isXs ? "gap-[5px]" : "gap-[7px]"}`} aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`block rounded-t-[2px] bg-[#E5B74B] ${isXs ? "h-[2.5px] w-[6px]" : "h-[3px] w-[8px]"}`}
          />
        ))}
      </span>
      <span
        className={`rounded-[3px] bg-gradient-to-b from-[#F0C866] to-[#DDA93A] font-sans font-bold tracking-[0.26em] text-[#611237] uppercase shadow-[0_1px_2px_rgba(97,18,55,0.2)] ${
          isXs ? "px-1.5 py-[2px] text-[8px]" : "px-2 py-[3px] text-[9px]"
        }`}
      >
        Blooms
      </span>
    </span>
  );
}

/** Greeting card full botanical brick flower stem + blue butterfly (Variasi 4). */
export function BrandCardFlower({ className = "h-16 w-16" }: { className?: string }) {
  return (
    <svg viewBox="0 0 88 96" fill="none" className={`shrink-0 ${className}`} aria-hidden="true">
      <defs>
        <radialGradient id="ab4c-petal" cx="38%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#F6B8CF" />
          <stop offset="68%" stopColor="#EA8FB0" />
          <stop offset="100%" stopColor="#D46F95" />
        </radialGradient>
        <radialGradient id="ab4c-gold" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#F7DA88" />
          <stop offset="65%" stopColor="#E5B74B" />
          <stop offset="100%" stopColor="#C5922A" />
        </radialGradient>
      </defs>
      {/* Stem */}
      <rect x="37" y="54" width="4" height="36" rx="2" fill="#3E7B58" />
      {/* Left 2-stud brick leaf */}
      <g transform="rotate(-24 36 74)">
        <rect x="14" y="69" width="22" height="10" rx="5" fill="#4E8E69" stroke="#316347" strokeWidth="0.8" />
        <circle cx="21" cy="74" r="2" fill="#70AE8A" />
        <circle cx="29" cy="74" r="2" fill="#70AE8A" />
      </g>
      {/* Right 2-stud brick leaf */}
      <g transform="rotate(24 42 74)">
        <rect x="42" y="69" width="22" height="10" rx="5" fill="#4E8E69" stroke="#316347" strokeWidth="0.8" />
        <circle cx="49" cy="74" r="2" fill="#70AE8A" />
        <circle cx="57" cy="74" r="2" fill="#70AE8A" />
      </g>
      {/* 8-petal pink brick bloom */}
      <g transform="translate(7 2)">
        <BrickFlowerGlyph prefix="ab4c" />
      </g>
      {/* Tiny pastel sky-blue butterfly */}
      <g transform="translate(65 10) rotate(12)">
        <ellipse cx="6" cy="7" rx="5" ry="6.5" transform="rotate(-28 6 7)" fill="#8AC0E8" stroke="#538AB8" strokeWidth="0.7" />
        <ellipse cx="12.5" cy="9" rx="4" ry="5" transform="rotate(28 12.5 9)" fill="#A8D4F4" stroke="#538AB8" strokeWidth="0.7" />
        <line x1="9.2" y1="4.5" x2="9.2" y2="14" stroke="#3B5D7C" strokeWidth="1" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export function BrandLogo({
  size = "md",
  className = "",
}: {
  size?: "sm" | "md";
  className?: string;
}) {
  const iconCls = size === "sm" ? "size-7" : "size-9";
  const textCls = size === "sm" ? "text-[20px]" : "text-[24px]";
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <BrandBadge className={`${iconCls} shadow-xs shadow-brand/20`} />
      <span className="inline-flex items-center gap-1.5 leading-none">
        <span className={`font-serif ${textCls} leading-none font-semibold text-brand`}>Ayasha</span>
        <BloomsBrickPill size="xs" />
      </span>
    </span>
  );
}
