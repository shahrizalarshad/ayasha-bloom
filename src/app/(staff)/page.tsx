import Link from "next/link";
import { OrderTable } from "@/components/OrderTable";
import { WorkshopCockpit } from "@/components/WorkshopCockpit";
import {
  DEFAULT_SETTINGS,
  addDays,
  getHolidayState,
  type ShopSettings,
} from "@/lib/catalog";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import {
  ACTIVE_STATUSES,
  formatDate,
  formatRM,
  todayMY,
  type OrderSummary,
} from "@/lib/orders";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "today", label: "tabToday" },
  { key: "week", label: "tabWeek" },
  { key: "overdue", label: "tabLate" },
  { key: "pending", label: "tabPending" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

const LEGACY_TAB_MAP: Record<string, TabKey> = {
  hari: "today",
  minggu: "week",
  lewat: "overdue",
};

type SearchParams = Promise<{ tab?: string }>;

export default async function TodayPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { tab: rawTab } = await searchParams;
  const mappedTab = rawTab ? (LEGACY_TAB_MAP[rawTab] ?? rawTab) : undefined;
  const tab: TabKey = TABS.some((tb) => tb.key === mappedTab)
    ? (mappedTab as TabKey)
    : "today";

  const [{ lang, t }, supabase] = await Promise.all([getT(), createClient()]);
  const tt = t.today;
  const today = todayMY();
  const weekEnd = addDays(today, 7);

  // Semua query dijalankan serentak tanpa waterfall:
  const [
    { data, error },
    { data: pendingData, error: pendingErr },
    { data: unpaidData },
    { data: boardData },
    { data: settingsData },
  ] = await Promise.all([
    supabase
      .from("order_summaries")
      .select("*")
      .in("status", ACTIVE_STATUSES)
      .lte("due_date", weekEnd)
      .order("due_date"),
    supabase
      .from("order_summaries")
      .select("*")
      .in("status", ["inquiry", "quotation"])
      .order("due_date"),
    supabase
      .from("order_summaries")
      .select("*")
      .in("status", ["confirmed", "assembly", "siap", "dihantar", "selesai"])
      .gt("balance", 0)
      .order("due_date"),
    supabase
      .from("order_summaries")
      .select("*")
      .in("status", [...ACTIVE_STATUSES, "dihantar"])
      .order("due_date")
      .limit(60),
    supabase.from("shop_settings").select("*").eq("id", 1).maybeSingle(),
  ]);

  const active = (data ?? []) as OrderSummary[];
  const overdue = active.filter((o) => o.due_date < today);
  const dueToday = active.filter((o) => o.due_date === today);
  const upcoming = active.filter((o) => o.due_date > today);
  const pending = (pendingData ?? []) as OrderSummary[];
  const unpaid = (unpaidData ?? []) as OrderSummary[];
  const boardOrders = (boardData ?? []) as OrderSummary[];
  const assemblyCount = boardOrders.filter(
    (o) => o.status === "assembly",
  ).length;
  const unpaidTotal = unpaid.reduce((sum, o) => sum + Number(o.balance), 0);
  const readError = error ?? pendingErr;
  const settings = {
    ...DEFAULT_SETTINGS,
    ...(settingsData ?? {}),
  } as ShopSettings;
  const holiday = getHolidayState(settings, today, lang);
  const holidayText = holiday.active
    ? t.holiday.badgeActive(
        holiday.reopen ? formatDate(holiday.reopen, lang) : null,
      )
    : holiday.upcoming && holiday.start
      ? t.holiday.badgeUpcoming(
          formatDate(holiday.start, lang),
          holiday.reopen ? formatDate(holiday.reopen, lang) : null,
        )
      : null;

  const lists: Record<
    TabKey,
    { orders: OrderSummary[]; empty: string; showDate: boolean }
  > = {
    today: { orders: dueToday, empty: tt.emptyToday, showDate: false },
    week: { orders: upcoming, empty: tt.emptyWeek, showDate: true },
    overdue: { orders: overdue, empty: tt.emptyLate, showDate: true },
    pending: { orders: pending, empty: tt.emptyPending, showDate: true },
  };
  const counts: Record<TabKey, number> = {
    today: dueToday.length,
    week: upcoming.length,
    overdue: overdue.length,
    pending: pending.length,
  };
  const current = lists[tab];
  const dayName = t.days[new Date(`${today}T00:00:00Z`).getUTCDay()];

  return (
    <div className="space-y-5 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-8 lg:space-y-0">
      <div className="space-y-5">
        <div>
          <p className="eyebrow">
            {dayName} · {tt.briefingEyebrow}
          </p>
          <h1 className="mt-1 font-serif text-[32px] leading-none font-semibold lg:text-[40px]">
            {formatDate(today, lang)}
          </h1>
          {readError && (
            <p role="alert" className="mt-2 text-sm text-red-700">
              {tt.readError(readError.message)}
            </p>
          )}
          {holidayText && (
            <p
              role="status"
              className={`mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border px-4 py-2.5 text-sm font-medium ${
                holiday.active
                  ? "border-brand/40 bg-brand text-white"
                  : "border-brand/30 bg-brand/[0.06] text-brand"
              }`}
            >
              <span>{holidayText}</span>
              <Link href="/settings" className="underline underline-offset-2">
                {t.holiday.badgeLink}
              </Link>
            </p>
          )}
        </div>

        {/* Mobile Morning Briefing KPI Strip */}
        <div className="grid grid-cols-3 divide-x divide-line-soft overflow-hidden rounded-2xl border border-line bg-surface lg:hidden">
          <Kpi
            href="/"
            label={tt.kpiToday}
            value={dueToday.length}
            active={tab === "today"}
          />
          <Kpi
            href="/?tab=overdue"
            label={tt.kpiLate}
            value={overdue.length}
            alert={overdue.length > 0}
            active={tab === "overdue"}
          />
          <Kpi
            href={unpaid.length > 0 ? "#unpaid-balances" : "/orders"}
            label={tt.kpiUnpaid}
            value={formatRM(unpaidTotal)}
            small
          />
        </div>

        <div>
          <nav
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0"
            aria-label={tt.filterLabel}
          >
            {TABS.map((tb) => {
              const on = tb.key === tab;
              return (
                <Link
                  key={tb.key}
                  href={tb.key === "today" ? "/" : `/?tab=${tb.key}`}
                  aria-current={on ? "page" : undefined}
                  className={`flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition ${
                    on
                      ? "border-brand bg-brand text-white"
                      : "border-line bg-surface text-muted hover:border-brand/40 hover:text-ink"
                  }`}
                >
                  {tt[tb.label]}
                  <span
                    className={`text-xs ${on ? "text-white/80" : "text-faint"}`}
                  >
                    {counts[tb.key]}
                  </span>
                </Link>
              );
            })}
          </nav>

          <div className="mt-3">
            <WorkshopCockpit
              orders={current.orders}
              boardOrders={boardOrders}
              empty={current.empty}
              showDate={current.showDate}
              today={today}
              shop={{
                deposit_percent: settings.deposit_percent,
                bank_name: settings.bank_name,
                bank_account_no: settings.bank_account_no,
                bank_account_name: settings.bank_account_name,
              }}
            />
          </div>
        </div>

        <p className="text-center text-sm lg:text-left">
          <Link
            href="/orders"
            className="inline-flex min-h-10 items-center font-medium text-brand hover:underline"
          >
            {tt.seeAll}
          </Link>
        </p>
      </div>

      <aside className="space-y-5 lg:sticky lg:top-10">
        <div className="hidden grid-cols-2 gap-3 lg:grid">
          <KpiCard
            href="/"
            label={tt.cardDueToday}
            value={dueToday.length}
            active={tab === "today"}
          />
          <KpiCard
            href="/?tab=overdue"
            label={tt.cardLate}
            value={overdue.length}
            tone={overdue.length > 0 ? "danger" : "default"}
            active={tab === "overdue"}
          />
          <KpiCard
            href="/orders?status=assembly"
            label={tt.cardAssembly}
            value={assemblyCount}
            tone={assemblyCount > 0 ? "warm" : "default"}
          />
          <KpiCard
            href="/?tab=pending"
            label={tt.cardPending}
            value={pending.length}
            tone={pending.length > 0 ? "brand" : "default"}
            active={tab === "pending"}
          />
          <Link
            href={unpaid.length > 0 ? "#unpaid-balances" : "/orders"}
            className="col-span-2 block rounded-2xl bg-brand px-5 py-4 text-white transition hover:bg-brand-dark"
          >
            <div className="text-xs text-white/80">{tt.unpaidTitle}</div>
            <div className="mt-1 text-2xl font-semibold">
              {formatRM(unpaidTotal)}
            </div>
            <div className="text-xs text-white/80">
              {tt.orderCount(unpaid.length)}
            </div>
          </Link>
        </div>

        {unpaid.length > 0 && (
          <section id="unpaid-balances" className="scroll-mt-20">
            <h2 className="section-title">{tt.unpaidTitle}</h2>
            <OrderTable orders={unpaid} empty="" compact />
          </section>
        )}
      </aside>
    </div>
  );
}

function KpiCard({
  href,
  label,
  value,
  tone = "default",
  active,
}: {
  href: string;
  label: string;
  value: number;
  tone?: "default" | "danger" | "warm" | "brand";
  active?: boolean;
}) {
  const numColor =
    tone === "danger"
      ? "text-red-600"
      : tone === "warm"
        ? "text-terracotta"
        : tone === "brand"
          ? "text-brand"
          : "text-ink";
  return (
    <Link
      href={href}
      className={`block rounded-2xl border px-4 py-3.5 transition ${
        active
          ? "border-brand/50 bg-brand-soft/40"
          : "border-line bg-surface hover:border-brand/35 hover:bg-canvas/60"
      }`}
    >
      <div className={`text-2xl font-semibold ${numColor}`}>{value}</div>
      <div className="mt-0.5 text-xs text-muted">{label}</div>
    </Link>
  );
}

function Kpi({
  href,
  label,
  value,
  alert,
  small,
  active,
}: {
  href: string;
  label: string;
  value: string | number;
  alert?: boolean;
  small?: boolean;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      className={`block px-3 py-3.5 text-center transition hover:bg-canvas sm:py-4 ${active ? "bg-brand-soft/40" : ""}`}
    >
      <div
        className={`font-semibold ${small ? "text-[17px] leading-7 sm:text-xl" : "text-2xl leading-7"} ${
          alert ? "text-red-600" : "text-ink"
        }`}
      >
        {value}
      </div>
      <div className="mt-0.5 text-xs text-muted">{label}</div>
    </Link>
  );
}
