"use client";

import { useActionState } from "react";
import type { ShopSettings } from "@/lib/catalog";
import { useT } from "@/lib/i18n/client";
import { submitWith } from "@/lib/useFormSubmit";

type State = { error?: string; ok?: boolean };

type Props = {
  action: (prev: State, formData: FormData) => Promise<State>;
  settings: ShopSettings;
  qrUrl: string | null;
};

export function SettingsForm({ action, settings: s, qrUrl }: Props) {
  const [state, formAction, pending] = useActionState<State, FormData>(action, {});
  const { t } = useT();
  const f = t.settings;

  return (
    <form onSubmit={submitWith(formAction)} className="space-y-4">
      <section className="card space-y-4">
        <h2 className="section-title">{f.acceptTitle}</h2>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="accepting_orders" defaultChecked={s.accepting_orders} className="mt-0.5 size-4 accent-brand" />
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
            <input id="daily_order_limit" name="daily_order_limit" type="number" min={0} max={100} defaultValue={s.daily_order_limit} className="input" />
            <p className="mt-1 text-xs text-faint">{f.dailyHint}</p>
          </div>
          <div>
            <label className="label" htmlFor="lead_days">
              {f.lead}
            </label>
            <input id="lead_days" name="lead_days" type="number" min={0} max={60} defaultValue={s.lead_days} className="input" />
            <p className="mt-1 text-xs text-faint">{f.leadHint}</p>
          </div>
          <div>
            <label className="label" htmlFor="delivery_fee">
              {f.fee}
            </label>
            <input id="delivery_fee" name="delivery_fee" inputMode="decimal" defaultValue={String(s.delivery_fee)} className="input" />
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
            <input id="whatsapp_phone" name="whatsapp_phone" type="tel" defaultValue={s.whatsapp_phone ?? ""} placeholder="012-345 6789" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="deposit_percent">
              {f.deposit}
            </label>
            <input id="deposit_percent" name="deposit_percent" type="number" min={0} max={100} defaultValue={s.deposit_percent} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="bank_name">
              {f.bankName}
            </label>
            <input id="bank_name" name="bank_name" defaultValue={s.bank_name ?? ""} placeholder="Maybank" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="bank_account_no">
              {f.accountNo}
            </label>
            <input id="bank_account_no" name="bank_account_no" defaultValue={s.bank_account_no ?? ""} className="input" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="bank_account_name">
              {f.accountName}
            </label>
            <input id="bank_account_name" name="bank_account_name" defaultValue={s.bank_account_name ?? ""} className="input" />
          </div>
        </div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="grid size-32 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-canvas">
            {qrUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qrUrl} alt="QR DuitNow" className="size-full object-contain" />
            ) : (
              <span className="text-xs text-faint">{f.noQr}</span>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <label className="label" htmlFor="duitnow_qr">
              {f.qr}
            </label>
            <input id="duitnow_qr" name="duitnow_qr" type="file" accept="image/jpeg,image/png,image/webp" className="file-input" />
            {qrUrl && (
              <label className="flex items-center gap-2 text-sm text-muted">
                <input type="checkbox" name="remove_qr" className="size-4 accent-brand" />
                {f.removeQr}
              </label>
            )}
          </div>
        </div>
      </section>

      {state.error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{state.error}</p>
      )}
      {state.ok && !pending && (
        <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{f.saved}</p>
      )}
      <button className="btn w-full sm:w-auto" disabled={pending}>
        {pending ? t.common.saving : f.save}
      </button>
    </form>
  );
}
