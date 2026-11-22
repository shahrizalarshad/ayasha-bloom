import { SettingsForm } from "@/components/SettingsForm";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_SETTINGS, publicImageUrl, type ShopSettings } from "@/lib/catalog";
import { formatDate, todayMY } from "@/lib/orders";
import { addClosedDate, removeClosedDate, saveSettings } from "./actions";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const supabase = await createClient();
  const today = todayMY();
  const [{ data }, { data: closed }] = await Promise.all([
    supabase.from("shop_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("closed_dates").select("day, reason").gte("day", today).order("day"),
  ]);
  const { lang, t } = await getT();
  const st = t.settings;
  const settings = { ...DEFAULT_SETTINGS, ...(data ?? {}) } as ShopSettings;

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="font-serif text-[32px] leading-none font-semibold">{st.title}</h1>
      <SettingsForm action={saveSettings} settings={settings} qrUrl={publicImageUrl(settings.duitnow_qr_path)} />

      <section className="card">
        <h2 className="section-title">{st.closedTitle}</h2>
        <p className="-mt-1 mb-3 text-sm text-muted">{st.closedHint}</p>
        {(closed ?? []).length > 0 && (
          <ul className="mb-4 divide-y divide-line-soft rounded-xl border border-line">
            {(closed ?? []).map((c) => (
              <li key={c.day} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="font-medium">{formatDate(c.day, lang)}</span>
                <span className="min-w-0 flex-1 truncate text-muted">{c.reason}</span>
                <form action={removeClosedDate.bind(null, c.day)}>
                  <button className="text-xs font-medium text-muted hover:text-red-700">{t.common.remove}</button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form action={addClosedDate} className="grid gap-2 sm:grid-cols-[180px_minmax(0,1fr)_auto]">
          <input name="day" type="date" min={today} required className="input" aria-label={st.date} />
          <input name="reason" placeholder={st.reasonPlaceholder} className="input" />
          <button className="btn-secondary">{t.common.add}</button>
        </form>
      </section>
    </div>
  );
}
