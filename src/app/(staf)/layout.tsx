import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandBadge, BrandLogo } from "@/components/BrandMark";
import { ConfirmButton } from "@/components/ConfirmButton";
import { InstallApp } from "@/components/InstallApp";
import { LangSwitch } from "@/components/LangSwitch";
import { BottomNav, SideNav } from "@/components/Nav";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { logout } from "../login/actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: { absolute: t.nav.staffMetaTitle } };
}

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const [{ data: userData }, { t }] = await Promise.all([supabase.auth.getUser(), getT()]);
  const user = userData.user;
  if (!user) redirect("/login");

  const email = user.email ?? "";
  const { data: staffRow } = await supabase.from("staff").select("user_id").eq("user_id", user.id).maybeSingle();

  if (!staffRow) {
    return (
      <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
        <div className="mb-6 flex justify-end">
          <LangSwitch />
        </div>
        <div className="card space-y-4 p-6 text-center">
          <BrandBadge className="mx-auto size-12 shadow-sm shadow-brand/20" />
          <p className="font-serif text-[28px] leading-none font-semibold text-brand">Ayasha Blooms</p>
          <h1 className="text-lg font-semibold text-ink">{t.staffGate.title}</h1>
          <p className="text-sm leading-relaxed text-muted">{t.staffGate.body(email)}</p>
          <p className="rounded-xl bg-canvas px-4 py-3 text-xs leading-relaxed text-muted">{t.staffGate.hint}</p>
          <div className="flex flex-col gap-2 pt-2">
            <form action={logout}>
              <button type="submit" className="btn w-full">
                {t.nav.logout}
              </button>
            </form>
            <Link href="/katalog" className="btn-secondary w-full">
              {t.login.backToCatalog}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const initials = (email || "?").slice(0, 2).toUpperCase();

  return (
    <>
      <SideNav email={email} logout={logout} />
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
