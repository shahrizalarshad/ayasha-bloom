/**
 * Komponen identiti jenama rasmi Ayasha Blooms.
 * Serasi digunakan dalam Server Component dan Client Component.
 */

export function BrandBadge({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={`shrink-0 ${className}`} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#7D0A4F" />
      <rect x="2" y="2" width="60" height="60" rx="14" stroke="#FAF7F4" strokeOpacity="0.18" strokeWidth="1.2" />
      <g transform="rotate(45 32 32)" fill="#F3D0E2" fillOpacity="0.72">
        <path d="M32 13.5C35.2 17.1 36.6 21.6 35 26.4L32 30.2L29 26.4C27.4 21.6 28.8 17.1 32 13.5Z" />
        <path d="M32 50.5C28.8 46.9 27.4 42.4 29 37.6L32 33.8L35 37.6C36.6 42.4 35.2 46.9 32 50.5Z" />
        <path d="M13.5 32C17.1 28.8 21.6 27.4 26.4 29L30.2 32L26.4 35C21.6 36.6 17.1 35.2 13.5 32Z" />
        <path d="M50.5 32C46.9 35.2 42.4 36.6 37.6 35L33.8 32L37.6 29C42.4 27.4 46.9 28.8 50.5 32Z" />
      </g>
      <g fill="#FAF7F4">
        <path d="M32 10.5C36.5 15.2 38.2 21 36.1 26.5L32 30.8L27.9 26.5C25.8 21 27.5 15.2 32 10.5Z" />
        <path d="M32 53.5C27.5 48.8 25.8 43 27.9 37.5L32 33.2L36.1 37.5C38.2 43 36.5 48.8 32 53.5Z" />
        <path d="M10.5 32C15.2 27.5 21 25.8 26.5 27.9L30.8 32L26.5 36.1C21 38.2 15.2 36.5 10.5 32Z" />
        <path d="M53.5 32C48.8 36.5 43 38.2 37.5 36.1L33.2 32L37.5 27.9C43 25.8 48.8 27.5 53.5 32Z" />
      </g>
      <circle cx="32" cy="32" r="5.6" fill="#7D0A4F" />
      <circle cx="32" cy="32" r="2.8" fill="#F5D9A8" />
    </svg>
  );
}

export function BrandEmblem({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={`shrink-0 ${className}`} aria-hidden="true">
      <g transform="rotate(45 32 32)" fill="#D998B8">
        <path d="M32 10C35.8 14.2 37.5 19.6 35.6 25.4L32 30L28.4 25.4C26.5 19.6 28.2 14.2 32 10Z" />
        <path d="M32 54C28.2 49.8 26.5 44.4 28.4 38.6L32 34L35.6 38.6C37.5 44.4 35.8 49.8 32 54Z" />
        <path d="M10 32C14.2 28.2 19.6 26.5 25.4 28.4L30 32L25.4 35.6C19.6 37.5 14.2 35.8 10 32Z" />
        <path d="M54 32C49.8 35.8 44.4 37.5 38.6 35.6L34 32L38.6 28.4C44.4 26.5 49.8 28.2 54 32Z" />
      </g>
      <g fill="#7D0A4F">
        <path d="M32 6C37.2 11.4 39.2 18.2 36.8 24.8L32 30.2L27.2 24.8C24.8 18.2 26.8 11.4 32 6Z" />
        <path d="M32 58C26.8 52.6 24.8 45.8 27.2 39.2L32 33.8L36.8 39.2C39.2 45.8 37.2 52.6 32 58Z" />
        <path d="M6 32C11.4 26.8 18.2 24.8 24.8 27.2L30.2 32L24.8 36.8C18.2 39.2 11.4 37.2 6 32Z" />
        <path d="M58 32C52.6 37.2 45.8 39.2 39.2 36.8L33.8 32L39.2 27.2C45.8 24.8 52.6 26.8 58 32Z" />
      </g>
      <circle cx="32" cy="32" r="6.6" fill="#FAF7F4" />
      <circle cx="32" cy="32" r="3.4" fill="#2B5944" />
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
  const iconCls = size === "sm" ? "size-7" : "size-8";
  const textCls = size === "sm" ? "text-[21px]" : "text-[25px]";
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <BrandBadge className={`${iconCls} shadow-xs shadow-brand/20`} />
      <span className={`font-serif ${textCls} leading-none font-semibold text-brand`}>Ayasha Blooms</span>
    </span>
  );
}
