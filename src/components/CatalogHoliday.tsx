import { PUBLIC_SITE_URL, SHOP_INSTAGRAM_HANDLE, SHOP_INSTAGRAM_URL, type HolidayState } from "@/lib/catalog";
import type { Dict } from "@/lib/i18n/dict";

type Props = { holiday: HolidayState; reopenText: string | null; t: Dict["holiday"] };

/** Mod Cuti: replaces every catalogue page while the shop is on holiday. No products, no order buttons. */
export function CatalogHoliday({ holiday, reopenText, t }: Props) {
  return (
    <div className="mag">
      <section className="m-statement m-holiday" aria-labelledby="holiday-title">
        <div className="m-label">{t.pageLabel}</div>
        <span className="m-dash" />
        <h1 id="holiday-title">{t.pageTitle}</h1>
        <p className="whitespace-pre-line">{holiday.message ?? t.pageDefault}</p>
        <div className="m-notice">
          <p>
            <b>{reopenText ? t.pageReopen(reopenText) : t.pageSoon}</b>
          </p>
        </div>
        <div className="m-actions">
          <a href={SHOP_INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="m-btn m-btn-line">
            {t.pageFollow} · {SHOP_INSTAGRAM_HANDLE}
          </a>
          <a href={PUBLIC_SITE_URL} className="m-btn">
            {t.pageHome}
          </a>
        </div>
      </section>
    </div>
  );
}
