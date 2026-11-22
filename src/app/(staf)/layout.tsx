import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { InstallApp } from "@/components/InstallApp";
import { ConfirmButton } from "@/components/ConfirmButton";
import { LangSwitch } from "@/components/LangSwitch";
import { BottomNav, SideNav } from "@/components/Nav";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { logout } from "../login/actions";

export const metadata: Metadata = { title: "Ayasha Blooms · Staf" };

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const email = user.email ?? "";
  const initials = (email || "?").slice(0, 2).toUpperCase();
  const { t } = await getT();

  return (
    <>
      <SideNav email={email} logout={logout} />
      <header className="sticky top-0 z-10 border-b border-line/70 bg-canvas/90 backdrop-blur lg:hidden">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-4 px-4 sm:h-16 sm:px-6">
          <Link href="/" className="font-serif text-[22px] leading-none font-semibold text-brand">
            Ayasha Blooms
          </Link>
          <LangSwitch className="ml-auto" />
          <form action={logout}>
            <ConfirmButton
              message={t.confirm.logout}
              className="grid size-9 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand"
              title={t.nav.logoutAs(email)}
              aria-label={t.nav.logout}
            >
              {initials}
            </ConfirmButton>
          </form>
        </div>
      </header>
      <div className="lg:pl-60">
        <main className="mx-auto max-w-3xl px-4 py-5 pb-28 sm:px-6 sm:py-8 lg:max-w-6xl lg:px-10 lg:py-10 lg:pb-10">
          <InstallApp variant="banner" className="mb-5" />
          {children}
        </main>
      </div>
      <BottomNav />
    </>
  );
}
