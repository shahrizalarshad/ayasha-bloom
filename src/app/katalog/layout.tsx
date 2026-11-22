import type { Metadata } from "next";
import Link from "next/link";
import { BrandEmblem, BrandLogo } from "@/components/BrandMark";
import { LangSwitch } from "@/components/LangSwitch";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: { absolute: t.catalog.metaTitle }, description: t.catalog.metaDescription };
}

export default async function CatalogLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getT();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-10 border-b border-line/70 bg-canvas/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-4 sm:px-6">
          <Link href="/katalog" className="inline-flex items-center">
            <BrandLogo size="md" />
          </Link>
          <span className="ml-3 hidden text-xs tracking-[0.08em] text-muted uppercase md:inline">{t.catalog.tagline}</span>
          <LangSwitch className="ml-auto" />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-10">{children}</main>
      <footer className="border-t border-line/70 py-6 text-center text-xs text-faint">
        <span className="inline-flex items-center justify-center gap-1.5">
          <BrandEmblem className="size-4 opacity-80" />
          <span>© Ayasha Blooms ·</span>
          <Link href="/login" className="inline-flex min-h-9 items-center px-1 hover:text-muted">
            {t.common.staff}
          </Link>
        </span>
      </footer>
    </div>
  );
}
