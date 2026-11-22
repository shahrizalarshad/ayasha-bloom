import type { Metadata } from "next";
import Link from "next/link";
import { LangSwitch } from "@/components/LangSwitch";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.catalog.metaTitle, description: t.catalog.metaDescription };
}

export default async function CatalogLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getT();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-10 border-b border-line/70 bg-canvas/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-4 sm:px-6">
          <Link href="/katalog" className="font-serif text-[26px] leading-none font-semibold text-brand">
            Ayasha Blooms
          </Link>
          <span className="ml-3 hidden text-xs tracking-[0.08em] text-muted uppercase sm:inline">{t.catalog.tagline}</span>
          <LangSwitch className="ml-auto" />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-10">{children}</main>
      <footer className="border-t border-line/70 py-6 text-center text-xs text-faint">
        © Ayasha Blooms ·{" "}
        <Link href="/login" className="inline-flex min-h-9 items-center px-1 hover:text-muted">
          {t.common.staff}
        </Link>
      </footer>
    </div>
  );
}
