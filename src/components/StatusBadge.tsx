import { STATUS_COLORS, STATUS_LABELS, STATUS_SHORT, type OrderStatus } from "@/lib/orders";

export function StatusBadge({ status, short = false }: { status: OrderStatus; short?: boolean }) {
  const c = STATUS_COLORS[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-current/25 px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${c.text}`}
    >
      <span className={`size-1.5 rounded-full ${c.dot}`} />
      {short ? STATUS_SHORT[status] : STATUS_LABELS[status]}
    </span>
  );
}

export function StatusDot({ status }: { status: OrderStatus }) {
  return <span className={`size-2 shrink-0 rounded-full ${STATUS_COLORS[status].dot}`} />;
}
