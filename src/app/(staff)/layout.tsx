import type { Metadata } from "next";
import { PUBLIC_CATALOG_URL } from "@/lib/catalog";
import { redirect } from "next/navigation";
import { BrandBadge } from "@/components/BrandMark";
import { LangSwitch } from "@/components/LangSwitch";
import { StaffShell } from "@/components/StaffShell";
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
            <a href={PUBLIC_CATALOG_URL} className="btn-secondary w-full">
              {t.login.backToCatalog}
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <StaffShell email={email} logout={logout}>
      {children}
    </StaffShell>
  );
}
