"use client";

import { useMemo, useState } from "react";
import { addDays } from "@/lib/catalog";
import { useT } from "@/lib/i18n/client";
import { formatDate } from "@/lib/orders";

type Props = {
  name: string;
  value: string;
  onChange: (iso: string) => void;
  minDate: string;
  maxDate: string;
  closedDates: string[];
  fullDates: string[];
};

function parseYearMonth(iso: string): { year: number; month: number } {
  const [y, m] = iso.slice(0, 7).split("-").map(Number);
  return { year: y, month: m - 1 };
}

function toIso(year: number, month: number, day: number): string {
  const m = String(month + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

function firstWeekday(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 1)).getUTCDay();
}

/**
 * Pemilih tarikh kalendar tersuai untuk pelanggan katalog.
 * Memaparkan tarikh tutup dan tarikh penuh secara visual serta mencadangkan tarikh kosong terawal.
 */
export function DatePicker({ name, value, onChange, minDate, maxDate, closedDates, fullDates }: Props) {
  const { lang, t } = useT();
  const f = t.publicOrder;

  const closedSet = useMemo(() => new Set(closedDates), [closedDates]);
  const fullSet = useMemo(() => new Set(fullDates), [fullDates]);

  const earliestAvailable = useMemo(() => {
    let cursor = minDate;
    for (let i = 0; i <= 125; i++) {
      if (cursor > maxDate) return null;
      if (!closedSet.has(cursor) && !fullSet.has(cursor)) return cursor;
      cursor = addDays(cursor, 1);
    }
    return null;
  }, [minDate, maxDate, closedSet, fullSet]);

  const initialYm = parseYearMonth(value || earliestAvailable || minDate);
  const [view, setView] = useState(initialYm);

  const minYm = parseYearMonth(minDate);
  const maxYm = parseYearMonth(maxDate);
  const canPrev = view.year > minYm.year || (view.year === minYm.year && view.month > minYm.month);
  const canNext = view.year < maxYm.year || (view.year === maxYm.year && view.month < maxYm.month);

  function shiftMonth(delta: number) {
    setView((cur) => {
      const next = new Date(Date.UTC(cur.year, cur.month + delta, 1));
      return { year: next.getUTCFullYear(), month: next.getUTCMonth() };
    });
  }

  function pickEarliest() {
    if (!earliestAvailable) return;
    onChange(earliestAvailable);
    setView(parseYearMonth(earliestAvailable));
  }

  const totalDays = daysInMonth(view.year, view.month);
  const leadingBlanks = firstWeekday(view.year, view.month);
  const monthLabel = `${t.months[view.month]} ${view.year}`;

  const cells: (number | null)[] = [
    ...Array.from({ length: leadingBlanks }, () => null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ];

  return (
    <div className="space-y-2.5">
      <input type="hidden" name={name} value={value} />

      <div className="flex flex-wrap items-center justify-between gap-2">
        {value ? (
          <span className="text-sm font-medium text-brand">{f.selectedDate(formatDate(value, lang))}</span>
        ) : earliestAvailable ? (
          <button
            type="button"
            onClick={pickEarliest}
            className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-full border border-brand/30 bg-brand-soft px-3.5 text-xs font-medium text-brand transition hover:bg-brand hover:text-white"
          >
            {f.pickEarliest(formatDate(earliestAvailable, lang))}
          </button>
        ) : (
          <span className="text-xs text-red-700">{f.noDatesAvailable}</span>
        )}
        <span className="text-xs text-faint">{f.earliest(formatDate(minDate, lang))}</span>
      </div>

      <div className="rounded-2xl border border-line bg-canvas/45 p-3">
        <div className="mb-2 flex items-center justify-between">
          <button
            type="button"
            disabled={!canPrev}
            onClick={() => shiftMonth(-1)}
            aria-label={f.prevMonth}
            className="grid size-11 cursor-pointer place-items-center rounded-xl text-ink transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-30"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="m15 6-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <span className="text-[15px] font-semibold text-ink">{monthLabel}</span>
          <button
            type="button"
            disabled={!canNext}
            onClick={() => shiftMonth(1)}
            aria-label={f.nextMonth}
            className="grid size-11 cursor-pointer place-items-center rounded-xl text-ink transition hover:bg-surface disabled:cursor-not-allowed disabled:opacity-30"
          >
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>

        <div className="grid grid-cols-7 text-center text-[11px] font-medium text-muted">
          {t.daysShort.map((d) => (
            <div key={d} className="py-1.5">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {cells.map((day, idx) => {
            if (day === null) return <div key={`blank-${idx}`} aria-hidden="true" />;
            const iso = toIso(view.year, view.month, day);
            const outOfRange = iso < minDate || iso > maxDate;
            const isClosed = !outOfRange && closedSet.has(iso);
            const isFull = !outOfRange && !isClosed && fullSet.has(iso);
            const disabled = outOfRange || isClosed || isFull;
            const selected = value === iso;
            const statusHint = isClosed
              ? f.legendClosed
              : isFull
                ? f.legendFull
                : undefined;

            return (
              <button
                key={iso}
                type="button"
                disabled={disabled}
                aria-pressed={selected}
                aria-label={statusHint ? `${formatDate(iso, lang)} — ${statusHint}` : formatDate(iso, lang)}
                title={statusHint}
                onClick={() => onChange(iso)}
                className={`relative flex h-10 flex-col items-center justify-center rounded-xl text-sm transition ${
                  selected
                    ? "bg-brand font-semibold text-white shadow-sm shadow-brand/25"
                    : outOfRange
                      ? "cursor-not-allowed text-faint/45"
                      : isClosed
                        ? "cursor-not-allowed bg-line-soft/80 text-faint line-through"
                        : isFull
                          ? "cursor-not-allowed bg-amber-50 text-amber-800/75"
                          : "cursor-pointer bg-surface font-medium text-ink hover:border hover:border-brand/40 hover:bg-brand-soft/60"
                }`}
              >
                <span>{day}</span>
                {isFull && <span className="mt-0.5 size-1 rounded-full bg-amber-600" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line-soft pt-2.5 text-[11px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm border border-line bg-surface" aria-hidden="true" />
            {f.legendAvailable}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-line-soft" aria-hidden="true" />
            {f.legendClosed}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-amber-100 ring-1 ring-amber-400/60" aria-hidden="true" />
            {f.legendFull}
          </span>
        </div>
      </div>
    </div>
  );
}
