import { getT } from "@/lib/i18n/server";
import { STATUS_COLORS, type OrderStatus } from "@/lib/orders";

export async function StatusBadge({ status, short = false }: { status: OrderStatus; short?: boolean }) {
  const { t } = await getT();
  const c = STATUS_COLORS[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-current/25 px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${c.text}`}
    >
      <span className={`size-1.5 rounded-full ${c.dot}`} />
      {short ? t.statusShort[status] : t.status[status]}
    </span>
  );
}

export function StatusDot({ status }: { status: OrderStatus }) {
  return <span className={`size-2 shrink-0 rounded-full ${STATUS_COLORS[status].dot}`} />;
}
