"use client";

import { useActionState, useEffect, useState } from "react";
import type { ActionResult } from "@/lib/actionState";
import type { ShopSettings } from "@/lib/catalog";
import { useT } from "@/lib/i18n/client";
import { submitWith } from "@/lib/useFormSubmit";

type Props = {
  action: (prev: ActionResult, formData: FormData) => Promise<ActionResult>;
  settings: ShopSettings;
  qrUrl: string | null;
  /** False until the Mod Cuti migration has run (columns missing). */
  holidayReady?: boolean;
};

export function SettingsForm({
  action,
  settings: s,
  qrUrl,
  holidayReady = true,
}: Props) {
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(
    action,
    {},
  );
  const { t } = useT();
  const f = t.settings;
  const h = t.holiday;
  const [holidayOn, setHolidayOn] = useState(Boolean(s.holiday_mode));
  const [localQr, setLocalQr] = useState<string | null>(null);
  const [removeQr, setRemoveQr] = useState(false);

  useEffect(() => {
    return () => {
      if (localQr) URL.revokeObjectURL(localQr);
    };
  }, [localQr]);

  const previewQr = localQr ?? (removeQr ? null : qrUrl);

  return (
    <form onSubmit={submitWith(formAction)} className="space-y-4">
      {holidayReady && (
        <section
          className={`card space-y-4 ${holidayOn ? "border-brand/50 bg-brand/[0.03]" : ""}`}
        >
          <input type="hidden" name="holiday_present" value="1" />
          <div>
            <h2 className="section-title">{h.title}</h2>
            <p className="-mt-1 text-sm text-muted">{h.hint}</p>
          </div>
          <label className="flex min-h-10 cursor-pointer items-start gap-3 text-sm">
            <input
              type="checkbox"
              name="holiday_mode"
              checked={holidayOn}
              onChange={(ev) => setHolidayOn(ev.target.checked)}
              className="mt-0.5 size-4 accent-brand"
            />
            <span>
              <span className="font-medium">{h.on}</span>
              <span className="block text-muted">{h.onHint}</span>
            </span>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="holiday_start">
                {h.start}
              </label>
              <input
                id="holiday_start"
                name="holiday_start"
                type="date"
                defaultValue={s.holiday_start ?? ""}
                className="input"
              />
              <p className="mt-1 text-xs text-faint">{h.startHint}</p>
            </div>
            <div>
              <label className="label" htmlFor="holiday_end">
                {h.end}
              </label>
              <input
                id="holiday_end"
                name="holiday_end"
                type="date"
                defaultValue={s.holiday_end ?? ""}
                className="input"
              />
              <p className="mt-1 text-xs text-faint">{h.endHint}</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="holiday_message_en">
                {h.msgEn}
              </label>
              <textarea
                id="holiday_message_en"
                name="holiday_message_en"
                rows={2}
                defaultValue={s.holiday_message_en ?? ""}
                placeholder={h.msgPlaceholderEn}
                className="input"
              />
            </div>
            <div>
              <label className="label" htmlFor="holiday_message_ms">
                {h.msgMs}
              </label>
              <textarea
                id="holiday_message_ms"
                name="holiday_message_ms"
                rows={2}
                defaultValue={s.holiday_message_ms ?? ""}
                placeholder={h.msgPlaceholderMs}
                className="input"
              />
            </div>
          </div>
          <p className="-mt-2 text-xs text-faint">{h.msgHint}</p>
        </section>
      )}

      <section className="card space-y-4">
        <h2 className="section-title">{f.acceptTitle}</h2>
        <label className="flex min-h-10 cursor-pointer items-start gap-3 text-sm">
          <input
            type="checkbox"
            name="accepting_orders"
            defaultChecked={s.accepting_orders}
            className="mt-0.5 size-4 accent-brand"
          />
          <span>
            <span className="font-medium">{f.open}</span>
            <span className="block text-muted">{f.openHint}</span>
          </span>
        </label>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="daily_order_limit">
              {f.daily}
            </label>
            <input
              id="daily_order_limit"
              name="daily_order_limit"
              type="number"
              min={0}
              max={100}
              defaultValue={s.daily_order_limit}
              className="input"
            />
            <p className="mt-1 text-xs text-faint">{f.dailyHint}</p>
          </div>
          <div>
            <label className="label" htmlFor="lead_days">
              {f.lead}
            </label>
            <input
              id="lead_days"
              name="lead_days"
              type="number"
              min={0}
              max={60}
              defaultValue={s.lead_days}
              className="input"
            />
            <p className="mt-1 text-xs text-faint">{f.leadHint}</p>
          </div>
          <div>
            <label className="label" htmlFor="delivery_fee">
              {f.fee}
            </label>
            <input
              id="delivery_fee"
              name="delivery_fee"
              inputMode="decimal"
              defaultValue={String(s.delivery_fee)}
              className="input"
            />
            <p className="mt-1 text-xs text-faint">{f.feeHint}</p>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="order_note">
            {f.note}
          </label>
          <textarea
            id="order_note"
            name="order_note"
            rows={2}
            defaultValue={s.order_note ?? ""}
            placeholder={f.notePlaceholder}
            className="input"
          />
        </div>
      </section>

      <section className="card space-y-4">
        <h2 className="section-title">{f.payTitle}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="whatsapp_phone">
              {f.whatsapp}
            </label>
            <input
              id="whatsapp_phone"
              name="whatsapp_phone"
              type="tel"
              defaultValue={s.whatsapp_phone ?? ""}
              placeholder="012-345 6789"
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="deposit_percent">
              {f.deposit}
            </label>
            <input
              id="deposit_percent"
              name="deposit_percent"
              type="number"
              min={0}
              max={100}
              defaultValue={s.deposit_percent}
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="bank_name">
              {f.bankName}
            </label>
            <input
              id="bank_name"
              name="bank_name"
              defaultValue={s.bank_name ?? ""}
              placeholder="Maybank"
              className="input"
            />
          </div>
          <div>
            <label className="label" htmlFor="bank_account_no">
              {f.accountNo}
            </label>
            <input
              id="bank_account_no"
              name="bank_account_no"
              defaultValue={s.bank_account_no ?? ""}
              className="input"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="bank_account_name">
              {f.accountName}
            </label>
            <input
              id="bank_account_name"
              name="bank_account_name"
              defaultValue={s.bank_account_name ?? ""}
              className="input"
            />
          </div>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="grid size-32 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-canvas">
            {previewQr ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewQr}
                alt="QR DuitNow"
                className="size-full object-contain"
              />
            ) : (
              <span className="text-xs text-faint">{f.noQr}</span>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <label className="label" htmlFor="duitnow_qr">
              {f.qr}
            </label>
            <input
              id="duitnow_qr"
              name="duitnow_qr"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="file-input"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setLocalQr(URL.createObjectURL(file));
                  setRemoveQr(false);
                } else {
                  setLocalQr(null);
                }
              }}
            />
            {qrUrl && !localQr && (
              <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm text-muted">
                <input
                  type="checkbox"
                  name="remove_qr"
                  checked={removeQr}
                  onChange={(e) => setRemoveQr(e.target.checked)}
                  className="size-4 accent-brand"
                />
                {f.removeQr}
              </label>
            )}
          </div>
        </div>
      </section>

      {state.error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {state.error}
        </p>
      )}
      {state.ok && !pending && (
        <p
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {state.ok}
        </p>
      )}
      <button className="btn w-full sm:w-auto" disabled={pending}>
        {pending ? t.common.saving : f.save}
      </button>
    </form>
  );
}
