"use client";

import { useActionState } from "react";
import type { ShopSettings } from "@/lib/catalog";
import { submitWith } from "@/lib/useFormSubmit";

type State = { error?: string; ok?: boolean };

type Props = {
  action: (prev: State, formData: FormData) => Promise<State>;
  settings: ShopSettings;
  qrUrl: string | null;
};

export function SettingsForm({ action, settings: s, qrUrl }: Props) {
  const [state, formAction, pending] = useActionState<State, FormData>(action, {});

  return (
    <form onSubmit={submitWith(formAction)} className="space-y-4">
      <section className="card space-y-4">
        <h2 className="section-title">Terima order dari katalog</h2>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="accepting_orders" defaultChecked={s.accepting_orders} className="mt-0.5 size-4 accent-brand" />
          <span>
            <span className="font-medium">Buka order</span>
            <span className="block text-muted">Tutup sementara bila cuti atau order terlalu banyak.</span>
          </span>
        </label>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="daily_order_limit">
              Had order sehari
            </label>
            <input id="daily_order_limit" name="daily_order_limit" type="number" min={0} max={100} defaultValue={s.daily_order_limit} className="input" />
            <p className="mt-1 text-xs text-faint">Termasuk order key-in staf.</p>
          </div>
          <div>
            <label className="label" htmlFor="lead_days">
              Lead time (hari)
            </label>
            <input id="lead_days" name="lead_days" type="number" min={0} max={60} defaultValue={s.lead_days} className="input" />
            <p className="mt-1 text-xs text-faint">Tarikh paling awal pelanggan boleh pilih.</p>
          </div>
          <div>
            <label className="label" htmlFor="delivery_fee">
              Caj hantar asas (RM)
            </label>
            <input id="delivery_fee" name="delivery_fee" inputMode="decimal" defaultValue={String(s.delivery_fee)} className="input" />
            <p className="mt-1 text-xs text-faint">Staf boleh ubah ikut jarak.</p>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="order_note">
            Nota untuk pelanggan (pilihan)
          </label>
          <textarea
            id="order_note"
            name="order_note"
            rows={2}
            defaultValue={s.order_note ?? ""}
            placeholder="Contoh: Harga hantar ikut jarak, staf akan sahkan melalui WhatsApp."
            className="input"
          />
        </div>
      </section>

      <section className="card space-y-4">
        <h2 className="section-title">Bayaran dan hubungi</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="whatsapp_phone">
              No. WhatsApp kedai
            </label>
            <input id="whatsapp_phone" name="whatsapp_phone" type="tel" defaultValue={s.whatsapp_phone ?? ""} placeholder="012-345 6789" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="deposit_percent">
              Deposit (%)
            </label>
            <input id="deposit_percent" name="deposit_percent" type="number" min={0} max={100} defaultValue={s.deposit_percent} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="bank_name">
              Nama bank
            </label>
            <input id="bank_name" name="bank_name" defaultValue={s.bank_name ?? ""} placeholder="Maybank" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="bank_account_no">
              No. akaun
            </label>
            <input id="bank_account_no" name="bank_account_no" defaultValue={s.bank_account_no ?? ""} className="input" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="bank_account_name">
              Nama pemegang akaun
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
              <span className="text-xs text-faint">Tiada QR</span>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <label className="label" htmlFor="duitnow_qr">
              Gambar QR DuitNow
            </label>
            <input id="duitnow_qr" name="duitnow_qr" type="file" accept="image/jpeg,image/png,image/webp" className="file-input" />
            {qrUrl && (
              <label className="flex items-center gap-2 text-sm text-muted">
                <input type="checkbox" name="remove_qr" className="size-4 accent-brand" />
                Buang QR
              </label>
            )}
          </div>
        </div>
      </section>

      {state.error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{state.error}</p>
      )}
      {state.ok && !pending && (
        <p className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">Tetapan disimpan.</p>
      )}
      <button className="btn w-full sm:w-auto" disabled={pending}>
        {pending ? "Menyimpan..." : "Simpan tetapan"}
      </button>
    </form>
  );
}
