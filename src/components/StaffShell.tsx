"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useT } from "@/lib/i18n/client";
import { BrandLogo } from "./BrandMark";
import { ConfirmButton } from "./ConfirmButton";
import { InstallApp } from "./InstallApp";
import { LangSwitch } from "./LangSwitch";
import { BottomNav, SideNav } from "./Nav";
import { PanelLeftOpenIcon, StaffSidebarProvider, useStaffSidebar } from "./StaffSidebarContext";

type Props = {
  email: string;
  logout: () => Promise<void>;
  children: React.ReactNode;
};

function StaffShellInner({ email, logout, children }: Props) {
  const path = usePathname();
  const { t } = useT();
  const { sidebarHidden, toggleSidebar } = useStaffSidebar();

  const isShopRoute = path.startsWith("/shop");
  const hideMobileChrome = sidebarHidden && isShopRoute;
  const initials = (email || "?").slice(0, 2).toUpperCase();

  return (
    <>
      <SideNav email={email} logout={logout} />

      {/* Desktop restore button on non-shop routes when sidebar is hidden */}
      {sidebarHidden && !isShopRoute && (
        <button
          type="button"
          onClick={toggleSidebar}
          title={t.nav.showSidebar}
          aria-label={t.nav.showSidebar}
          aria-expanded={false}
          className="fixed top-4 left-3 z-30 hidden size-10 cursor-pointer place-items-center rounded-xl border border-line bg-surface/95 text-muted shadow-md backdrop-blur transition hover:border-brand/40 hover:bg-brand-soft/60 hover:text-brand lg:grid"
        >
          <PanelLeftOpenIcon className="size-4.5" />
        </button>
      )}

      {!hideMobileChrome && (
        <header className="sticky top-0 z-10 border-b border-line/70 bg-canvas/90 backdrop-blur lg:hidden">
          <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4 sm:h-16 sm:px-6">
            <Link href="/" className="inline-flex items-center">
              <BrandLogo size="sm" />
            </Link>
            <LangSwitch className="ml-auto" />
            <form action={logout}>
              <ConfirmButton
                message={t.confirm.logout}
                confirmLabel={t.nav.logout}
                className="grid size-11 cursor-pointer place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand transition hover:bg-brand hover:text-white"
                title={t.nav.logoutAs(email)}
                aria-label={t.nav.logout}
              >
                {initials}
              </ConfirmButton>
            </form>
          </div>
        </header>
      )}

      <div className={sidebarHidden ? (isShopRoute ? "lg:pl-0" : "lg:pl-14") : "lg:pl-60"}>
        <main className="mx-auto max-w-3xl px-4 py-5 pb-28 sm:px-6 sm:py-8 lg:max-w-6xl lg:px-10 lg:py-10 lg:pb-10">
          <InstallApp variant="banner" className="mb-5" />
          {children}
        </main>
      </div>

      {!hideMobileChrome && <BottomNav />}
    </>
  );
}

export function StaffShell(props: Props) {
  return (
    <StaffSidebarProvider>
      <StaffShellInner {...props} />
    </StaffSidebarProvider>
  );
}
