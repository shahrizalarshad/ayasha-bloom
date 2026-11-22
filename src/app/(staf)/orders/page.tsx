import Link from "next/link";
import { OrderTable } from "@/components/OrderTable";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { ORDER_STATUSES, isOrderStatus, type OrderSummary } from "@/lib/orders";

export const dynamic = "force-dynamic";

const PAGE_LIMIT = 200;

type SearchParams = Promise<{ status?: string; q?: string }>;

function href(status: string | undefined, q: string | undefined) {
  const p = new URLSearchParams();
  if (status) p.set("status", status);
  if (q) p.set("q", q);
  const s = p.toString();
  return s ? `/orders?${s}` : "/orders";
}

export default async function OrdersPage({ searchParams }: { searchParams: SearchParams }) {
  const { status: rawStatus, q } = await searchParams;
  const status = isOrderStatus(rawStatus) ? rawStatus : undefined;
  const [supabase, { t }] = await Promise.all([createClient(), getT()]);

  let query = supabase
    .from("order_summaries")
    .select("*")
    .order("due_date", { ascending: false })
    .limit(PAGE_LIMIT + 1);
  if (status) query = query.eq("status", status);
  const term = q?.trim().replace(/[%,()]/g, "");
  if (term) {
    query = query.or(
      `customer_name.ilike.%${term}%,customer_phone.ilike.%${term}%,order_no.ilike.%${term}%,design.ilike.%${term}%`,
    );
  }
  const { data, error } = await query;
  const raw = (data ?? []) as OrderSummary[];
  const hasMore = raw.length > PAGE_LIMIT;
  const orders = hasMore ? raw.slice(0, PAGE_LIMIT) : raw;
  const hasFilter = Boolean(term || status);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <h1 className="font-serif text-[32px] leading-none font-semibold">{t.orders.title}</h1>
        <span className="text-sm text-muted">
          {hasMore ? `${PAGE_LIMIT}+` : t.orders.count(orders.length)}
        </span>
      </div>

      <form className="flex gap-2">
        {status && <input type="hidden" name="status" value={status} />}
        <div className="relative flex-1">
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-faint"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          <input
            name="q"
            type="search"
            defaultValue={q}
            key={q ?? ""}
            placeholder={t.orders.searchPlaceholder}
            className={`input pl-11 ${q ? "pr-11" : ""}`}
          />
          {q && (
            <Link
              href={href(status, undefined)}
              aria-label={t.common.clear}
              className="absolute top-1/2 right-1 grid size-10 -translate-y-1/2 place-items-center rounded-lg text-lg text-faint transition hover:bg-canvas hover:text-ink"
            >
              ×
            </Link>
          )}
        </div>
        <button type="submit" className="btn-secondary shrink-0 px-4">
          {t.common.search}
        </button>
      </form>

      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" aria-label={t.orders.filterLabel}>
        <Chip href={href(undefined, q)} on={!status} label={t.common.all} />
        {ORDER_STATUSES.map((s) => (
          <Chip key={s} href={href(s, q)} on={status === s} label={t.statusShort[s]} />
        ))}
      </nav>

      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {t.today.readError(error.message)}
        </p>
      ) : (
        <>
          <OrderTable orders={orders} empty={hasFilter ? t.orders.notFound : t.orders.none} />
          {orders.length === 0 && hasFilter && (
            <p className="text-center">
              <Link href="/orders" className="inline-flex min-h-10 items-center text-sm font-medium text-brand hover:underline">
                {t.orders.clearFilters}
              </Link>
            </p>
          )}
          {hasMore && (
            <p className="rounded-xl border border-line bg-surface px-4 py-3 text-center text-xs text-muted">
              {t.orders.limitNotice}
            </p>
          )}
        </>
      )}
    </div>
  );
}

function Chip({ href, on, label }: { href: string; on: boolean; label: string }) {
  return (
    <Link
      href={href}
      aria-current={on ? "page" : undefined}
      className={`flex h-10 shrink-0 items-center rounded-full border px-3.5 text-sm font-medium transition ${
        on ? "border-brand bg-brand text-white" : "border-line bg-surface text-muted hover:border-brand/40 hover:text-ink"
      }`}
    >
      {label}
    </Link>
  );
}
