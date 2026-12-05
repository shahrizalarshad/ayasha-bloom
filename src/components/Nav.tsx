"use client";

import Link from "next/link";
import { PUBLIC_CATALOG_URL } from "@/lib/catalog";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import { BrandLogo } from "./BrandMark";
import { ConfirmButton } from "./ConfirmButton";
import { LangSwitch } from "./LangSwitch";
import { PanelLeftCloseIcon, useStaffSidebar } from "./StaffSidebarContext";

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" strokeLinejoin="round" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" strokeLinecap="round" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
    </svg>
  );
}

function FlowerIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="9" r="2.2" />
      <path
        d="M12 6.8C12 4.5 13.5 3 15 3.5c1.4.5 1.3 2.6-.8 4.2M14.2 9c2.3 0 3.8 1.5 3.3 3-.5 1.4-2.6 1.3-4.2-.8M12 11.2c0 2.3-1.5 3.8-3 3.3-1.4-.5-1.3-2.6.8-4.2M9.8 9C7.5 9 6 7.5 6.5 6c.5-1.4 2.6-1.3 4.2.8M12 13v8M12 18c-1.5-1.8-3.5-2.3-5-2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChartIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 20h16M7 16v-4M12 16V8M17 16v-6" strokeLinecap="round" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </svg>
  );
}

function ShopCubeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 3 4 7.5v9L12 21l8-4.5v-9L12 3Z" strokeLinejoin="round" />
      <path d="M12 12 4 7.5M12 12l8-4.5M12 12v9" strokeLinejoin="round" />
    </svg>
  );
}

const ITEMS = [
  { href: "/", label: "today", icon: HomeIcon, match: (p: string) => p === "/" },
  {
    href: "/orders",
    label: "orders",
    icon: ListIcon,
    match: (p: string) => p.startsWith("/orders") && p !== "/orders/new",
  },
  { href: "/orders/new", label: "new", icon: PlusIcon, match: (p: string) => p === "/orders/new" },
  { href: "/products", label: "products", icon: FlowerIcon, match: (p: string) => p.startsWith("/products") },
  { href: "/profit", label: "profit", icon: ChartIcon, match: (p: string) => p.startsWith("/profit") },
  { href: "/settings", label: "settings", icon: GearIcon, match: (p: string) => p.startsWith("/settings") },
] as const;

/** Menu tepi untuk skrin besar (desktop). */
export function SideNav({ email, logout }: { email: string; logout: () => Promise<void> }) {
  const path = usePathname();
  const { t } = useT();
  const { sidebarHidden, toggleSidebar } = useStaffSidebar();
  return (
    <aside
      aria-hidden={sidebarHidden || undefined}
      inert={sidebarHidden}
      className={`fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-line bg-surface transition-transform duration-200 ease-out lg:flex ${
        sidebarHidden ? "-translate-x-full pointer-events-none" : "translate-x-0"
      }`}
    >
      <div className="flex items-center justify-between gap-2 px-4 pt-6 pb-5">
        <Link href="/" className="pl-1">
          <BrandLogo size="sm" />
        </Link>
        <button
          type="button"
          onClick={toggleSidebar}
          title={t.nav.hideSidebar}
          aria-label={t.nav.hideSidebar}
          aria-expanded={!sidebarHidden}
          className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-muted transition hover:bg-canvas hover:text-brand"
        >
          <PanelLeftCloseIcon className="size-4.5" />
        </button>
      </div>
      <div className="px-4">
        <Link href="/orders/new" className="btn w-full">
          {t.nav.newOrder}
        </Link>
      </div>
      <nav className="mt-5 flex flex-col gap-1 px-3" aria-label={t.nav.mainMenu}>
        {ITEMS.filter((i) => i.href !== "/orders/new").map((item) => {
          const active = item.match(path);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition ${
                active ? "bg-brand-soft text-brand" : "text-muted hover:bg-canvas hover:text-ink"
              }`}
            >
              <Icon />
              {t.nav[item.label]}
            </Link>
          );
        })}
        <Link
          href="/shop"
          aria-current={path.startsWith("/shop") ? "page" : undefined}
          className={`mt-1 flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition ${
            path.startsWith("/shop") ? "bg-brand-soft text-brand" : "text-muted hover:bg-canvas hover:text-ink"
          }`}
        >
          <ShopCubeIcon />
          <span>{t.nav.shop3d}</span>
          <span className="ml-auto rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-brand uppercase">
            3D
          </span>
        </Link>
      </nav>
      <div className="mt-auto space-y-3 px-4 pb-3">
        <a
          href={PUBLIC_CATALOG_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-9 items-center px-1 text-sm font-medium text-muted transition hover:text-brand"
        >
          {t.nav.viewCatalog}
        </a>
        <div>
          <LangSwitch />
        </div>
      </div>
      <form action={logout} className="border-t border-line-soft p-4">
        <p className="truncate px-1 text-xs text-faint">{email}</p>
        <ConfirmButton
          message={t.confirm.logout}
          confirmLabel={t.nav.logout}
          className="mt-1 inline-flex min-h-10 cursor-pointer items-center px-1 text-sm font-medium text-muted hover:text-brand"
        >
          {t.nav.logout}
        </ConfirmButton>
      </form>
    </aside>
  );
}

/** Menu bawah untuk telefon. */
export function BottomNav() {
  const path = usePathname();
  const { t } = useT();
  return (
    <nav
      aria-label={t.nav.mobileMenu}
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <div className="grid grid-cols-6">
        {ITEMS.map((item) => {
          const active = item.match(path);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 pt-2 pb-1.5 text-[11px] font-medium ${
                active ? "text-brand" : "text-faint"
              }`}
            >
              <Icon />
              {t.nav[item.label]}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
