import type { Metadata } from "next";
import { EB_Garamond } from "next/font/google";
import Link from "next/link";
import { LangSwitch } from "@/components/LangSwitch";
import { getT } from "@/lib/i18n/server";

const garamond = EB_Garamond({ subsets: ["latin"], variable: "--font-garamond", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: { absolute: t.catalog.metaTitle }, description: t.catalog.metaDescription };
}

export default async function CatalogLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getT();
  return (
    <div className={`catalog-theme ${garamond.variable} flex min-h-screen flex-col text-[17px]`}>
      {/* Header mirrors ayashablooms.com so the shop feels like the same house */}
      <header className="sticky top-0 z-10 border-b border-line/85 bg-canvas/[0.97] backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:h-[76px] sm:px-8">
          <Link href="/catalog" className="group flex items-center gap-2.5 leading-none" aria-label="Ayasha Blooms">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/logo-mark.svg"
              alt=""
              aria-hidden="true"
              className="size-9 shrink-0 drop-shadow-[0_2px_4px_rgba(123,35,65,0.18)] transition-transform duration-300 group-hover:rotate-12 sm:size-10"
            />
            <span className="flex flex-col items-start leading-none">
              <span className="display text-[1.6rem] leading-none font-semibold tracking-[0.02em] text-brand sm:text-[1.75rem]">
                Ayasha
              </span>
              <span className="mt-1 inline-flex flex-col items-center leading-none">
                <span className="flex gap-[5px]" aria-hidden="true">
                  {[0, 1, 2, 3].map((i) => (
                    <span key={i} className="block h-[2px] w-[6px] rounded-t-[1px] bg-[#E5B74B]" />
                  ))}
                </span>
                <span className="rounded-[2px] bg-gradient-to-b from-[#F0C866] to-[#DDA93A] px-2 py-[2px] font-sans text-[8px] font-bold tracking-[0.28em] text-[#611237] uppercase">
                  Blooms
                </span>
              </span>
            </span>
          </Link>
          <span className="tag ml-2 hidden text-[10px] text-muted md:inline">{t.catalog.tagline}</span>
          <LangSwitch className="ml-auto font-sans" />
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-8 sm:py-14">{children}</main>
      <footer className="border-t border-line bg-line-soft/60 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 sm:flex-row sm:justify-between sm:px-8">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo-mark.svg" alt="" aria-hidden="true" className="size-7 shrink-0" />
            <p className="display text-xl text-brand italic">{t.catalog.tagline}</p>
          </div>
          <div className="tag flex flex-wrap items-center justify-center gap-x-5 text-[10px] text-muted">
            <a href="https://ayashablooms.com" className="inline-flex min-h-9 items-center hover:text-brand">
              ayashablooms.com
            </a>
            <span className="whitespace-nowrap">© Ayasha Blooms</span>
            <Link href="/login" className="inline-flex min-h-9 items-center hover:text-brand">
              {t.common.staff}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
