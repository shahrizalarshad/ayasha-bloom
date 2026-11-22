"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" strokeLinejoin="round" />
    </svg>
  );
}

function ListIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" strokeLinecap="round" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 5v14M5 12h14" strokeLinecap="round" />
    </svg>
  );
}

const ITEMS = [
  { href: "/", label: "Hari ini", icon: HomeIcon, match: (p: string) => p === "/" },
  {
    href: "/orders",
    label: "Order",
    icon: ListIcon,
    match: (p: string) => p.startsWith("/orders") && p !== "/orders/new",
  },
  { href: "/orders/new", label: "Order baru", icon: PlusIcon, match: (p: string) => p === "/orders/new" },
];

/** Menu tepi untuk skrin besar (desktop). */
export function SideNav({ email, logout }: { email: string; logout: () => Promise<void> }) {
  const path = usePathname();
  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-line bg-surface lg:flex">
      <Link href="/" className="px-6 pt-7 pb-6 font-serif text-[26px] leading-none font-semibold text-brand">
        Ayasha Blooms
      </Link>
      <div className="px-4">
        <Link href="/orders/new" className="btn w-full">
          + Order baru
        </Link>
      </div>
      <nav className="mt-5 flex flex-col gap-1 px-3">
        {ITEMS.filter((i) => i.href !== "/orders/new").map((item) => {
          const active = item.match(path);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition ${
                active ? "bg-brand-soft text-brand" : "text-muted hover:bg-canvas hover:text-ink"
              }`}
            >
              <Icon />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <form action={logout} className="mt-auto border-t border-line-soft p-4">
        <p className="truncate px-1 text-xs text-faint">{email}</p>
        <button className="mt-1 px-1 text-sm font-medium text-muted hover:text-brand">Log keluar</button>
      </form>
    </aside>
  );
}

/** Menu bawah untuk telefon. */
export function BottomNav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <div className="grid grid-cols-3">
        {ITEMS.map((item) => {
          const active = item.match(path);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center gap-0.5 pt-2.5 pb-2 text-[11px] font-medium ${
                active ? "text-brand" : "text-faint"
              }`}
            >
              <Icon />
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
