import Link from "next/link";
import { BrandBadge } from "@/components/BrandMark";
import { getT } from "@/lib/i18n/server";

export default async function NotFound() {
  const { t } = await getT();
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <BrandBadge className="mb-4 size-12 shadow-sm shadow-brand/20" />
      <p className="eyebrow">404</p>
      <h1 className="mt-2 font-serif text-[36px] leading-tight font-semibold text-brand">{t.common.notFoundTitle}</h1>
      <p className="mt-3 text-[15px] text-muted">{t.common.notFoundText}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        <Link href="/catalog" className="btn">
          {t.catalog.eyebrow}
        </Link>
        <Link href="/" className="btn-secondary">
          {t.common.backHome}
        </Link>
      </div>
    </div>
  );
}
