import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyButton } from "@/components/CopyButton";
import { DownloadQrButton } from "@/components/DownloadQrButton";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_SETTINGS, depositAmount, publicImageUrl, type ShopSettings } from "@/lib/catalog";
import { formatDate, formatRM, whatsAppLink, type Fulfilment, type OrderStatus } from "@/lib/orders";

export const dynamic = "force-dynamic";

type Summary = {
  order_no: string;
  customer_name: string;
  design: string;
  due_date: string;
  fulfilment: Fulfilment;
  item_price: number;
  delivery_fee: number;
  total: number;
  card_message: string | null;
  details: string | null;
  /** Pilihan daripada RPC apabila Claude tambah `status` dan `price_from` (lihat docs/BACKEND_HANDOFF.md). */
  status?: OrderStatus;
  price_from?: boolean;
};

function trackerStage(status?: OrderStatus): number {
  if (!status || status === "inquiry" || status === "quotation") return 1;
  if (status === "confirmed" || status === "assembly") return 2;
  if (status === "siap" || status === "dihantar" || status === "selesai") return 3;
  return 1;
}

export default async function ThankYouPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [supabase, { lang, t }] = await Promise.all([createClient(), getT()]);
  const [{ data }, { data: s }] = await Promise.all([
    supabase.rpc("public_order_summary", { p_order_id: id }).maybeSingle<Summary>(),
    supabase.from("shop_settings").select("*").eq("id", 1).maybeSingle(),
  ]);
  if (!data) notFound();
  const o = data;
  const settings = { ...DEFAULT_SETTINGS, ...(s ?? {}) } as ShopSettings;
  const deposit = depositAmount(o.total, settings.deposit_percent);
  const qr = publicImageUrl(settings.duitnow_qr_path);

  const k = t.thanks;
  const message = [
    k.waHello(o.customer_name),
    k.waOrdered(o.order_no, o.design),
    k.waDate(formatDate(o.due_date, lang), t.fulfilment[o.fulfilment]),
    k.waTotal(formatRM(o.total)),
    deposit > 0 ? k.waDeposit(formatRM(deposit)) : "",
  ]
    .filter(Boolean)
    .join("\n");
  const wa = settings.whatsapp_phone ? whatsAppLink(settings.whatsapp_phone, message) : null;
  const hasBank = settings.bank_name || settings.bank_account_no;
  const deliveryFee = Number(o.delivery_fee);

  const activeStage = trackerStage(o.status);
  const stages = [k.stageReceived, k.stageDeposit, k.stageAssembly, k.stageReady];

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="text-center">
        <div
          className="mx-auto grid size-14 place-items-center rounded-full bg-sage-soft text-2xl font-semibold text-sage"
          aria-hidden="true"
        >
          ✓
        </div>
        <h1 className="mt-4 font-serif text-[34px] leading-tight font-semibold">{k.title(o.customer_name)}</h1>
        <p className="mt-2 text-[15px] text-muted">
          {k.receivedBefore} <span className="font-semibold text-ink">{o.order_no}</span>
          {k.receivedAfter && ` ${k.receivedAfter}`}.
        </p>
        <p className="mt-1 text-xs text-faint">{k.bookmarkHint}</p>
        <div className="mt-3 flex justify-center">
          <CopyButton text={o.order_no} label={k.copyOrderNo} />
        </div>
      </div>

      {/* 4-Stage Visual Order Tracker */}
      <section className="card py-4" aria-label="Order progress">
        <ol className="grid grid-cols-4 gap-2 text-center">
          {stages.map((label, idx) => {
            const done = idx < activeStage || (activeStage === 3 && idx === 3);
            const current = idx === activeStage && activeStage < 3;
            return (
              <li key={label} className="flex flex-col items-center gap-1.5">
                <span
                  className={`grid size-7 place-items-center rounded-full text-xs font-semibold ${
                    done
                      ? "bg-sage text-white"
                      : current
                        ? "border border-terracotta/40 bg-terracotta-soft text-terracotta"
                        : "bg-line-soft text-faint"
                  }`}
                >
                  {done ? "✓" : idx + 1}
                </span>
                <span
                  className={`text-xs font-medium ${
                    done ? "text-sage" : current ? "font-semibold text-terracotta" : "text-faint"
                  }`}
                >
                  {label}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Order Summary */}
      <section className="card space-y-2 text-sm">
        <Row label={k.design}>{o.design}</Row>
        <Row label={k.date}>{formatDate(o.due_date, lang)}</Row>
        <Row label={k.fulfilment}>{t.fulfilment[o.fulfilment]}</Row>
        {o.card_message && <Row label={k.card}>{o.card_message}</Row>}
        <div className="space-y-1.5 border-t border-line-soft pt-2.5">
          <Row label={k.itemPrice}>
            {o.price_from && t.common.from}
            {formatRM(o.item_price)}
          </Row>
          {o.fulfilment !== "pickup" && (
            <Row label={k.deliveryFee}>{deliveryFee > 0 ? formatRM(deliveryFee) : k.feeLater}</Row>
          )}
          <div className="flex justify-between border-t border-line-soft pt-2 text-base font-semibold">
            <span>{k.estimate}</span>
            <span className="text-brand">{formatRM(o.total)}</span>
          </div>
        </div>
      </section>

      {/* Payment & Next Steps */}
      <section className="card space-y-4">
        <div>
          <h2 className="section-title mb-1">{k.nextSteps}</h2>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted">
            {deposit > 0 && (
              <li>
                {k.payDepositBefore} <span className="font-semibold text-ink">{formatRM(deposit)}</span> {k.payDepositAfter}
              </li>
            )}
            <li>{wa ? k.sendReceipt : k.sendReceiptNoWa}</li>
            <li>{k.weConfirm}</li>
          </ol>
        </div>

        {(hasBank || qr) && (
          <div className="flex flex-col gap-4 rounded-xl border border-line-soft bg-canvas p-4 sm:flex-row sm:items-center">
            {qr && (
              <div className="flex flex-col items-center gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr} alt="QR DuitNow" className="size-40 rounded-lg bg-white object-contain p-1" />
                <DownloadQrButton url={qr} />
              </div>
            )}
            {hasBank && (
              <div className="flex-1 space-y-1 text-sm">
                <div className="eyebrow">{k.bankTransfer}</div>
                {settings.bank_name && <div className="font-medium">{settings.bank_name}</div>}
                {settings.bank_account_no && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <span className="text-lg font-semibold tracking-wide select-all">{settings.bank_account_no}</span>
                    <CopyButton text={settings.bank_account_no} label={k.copyAccountNo} />
                  </div>
                )}
                {settings.bank_account_name && <div className="text-muted">{settings.bank_account_name}</div>}
                {deposit > 0 && (
                  <div className="pt-1.5">
                    <span className="inline-flex rounded-lg bg-sage-soft px-2.5 py-1 text-xs font-semibold text-sage">
                      {t.publicOrder.depositToLock(settings.deposit_percent)}: {formatRM(deposit)}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className="btn w-full bg-[#1f8f4e] shadow-none hover:bg-[#187540]">
            {k.sendWa}
          </a>
        )}
      </section>

      <p className="text-center text-sm">
        <Link href="/catalog" className="inline-flex min-h-10 items-center font-medium text-brand hover:underline">
          {k.back}
        </Link>
      </p>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted">{label}</span>
      <span className="text-right">{children}</span>
    </div>
  );
}
