import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Katalog · Ayasha Blooms",
  description: "Flower brick bouquet yang kekal cantik selamanya. Pilih design dan order terus.",
};

export default function CatalogLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line/70 bg-canvas/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-4 sm:px-6">
          <Link href="/katalog" className="font-serif text-[26px] leading-none font-semibold text-brand">
            Ayasha Blooms
          </Link>
          <span className="ml-3 hidden text-xs tracking-[0.08em] text-muted uppercase sm:inline">Flower brick bouquet</span>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-10">{children}</main>
      <footer className="border-t border-line/70 py-6 text-center text-xs text-faint">
        © Ayasha Blooms ·{" "}
        <Link href="/login" className="hover:text-muted">
          Staf
        </Link>
      </footer>
    </div>
  );
}
