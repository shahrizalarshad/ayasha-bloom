import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_SETTINGS, depositAmount, publicImageUrl, type ShopSettings } from "@/lib/catalog";
import { FULFILMENT_LABELS, formatDate, formatRM, whatsAppLink, type Fulfilment } from "@/lib/orders";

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
};

export default async function ThankYouPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [{ data }, { data: s }] = await Promise.all([
    supabase.rpc("public_order_summary", { p_order_id: id }).maybeSingle<Summary>(),
    supabase.from("shop_settings").select("*").eq("id", 1).maybeSingle(),
  ]);
  if (!data) notFound();
  const o = data;
  const settings = { ...DEFAULT_SETTINGS, ...(s ?? {}) } as ShopSettings;
  const deposit = depositAmount(o.total, settings.deposit_percent);
  const qr = publicImageUrl(settings.duitnow_qr_path);

  const message = [
    `Salam Ayasha Blooms, saya ${o.customer_name}.`,
    `Saya baru order ${o.order_no}: ${o.design}`,
    `Tarikh: ${formatDate(o.due_date)} (${FULFILMENT_LABELS[o.fulfilment]})`,
    `Jumlah: ${formatRM(o.total)}`,
    deposit > 0 ? `Saya lampirkan resit deposit ${formatRM(deposit)}.` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const wa = settings.whatsapp_phone ? whatsAppLink(settings.whatsapp_phone, message) : null;
  const hasBank = settings.bank_name || settings.bank_account_no;

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="text-center">
        <div className="mx-auto grid size-14 place-items-center rounded-full bg-brand-soft text-2xl text-brand">✓</div>
        <h1 className="mt-4 font-serif text-[34px] leading-tight font-semibold">Terima kasih, {o.customer_name}!</h1>
        <p className="mt-2 text-[15px] text-muted">
          Order <span className="font-semibold text-ink">{o.order_no}</span> sudah kami terima.
        </p>
      </div>

      <section className="card space-y-2 text-sm">
        <Row label="Design">{o.design}</Row>
        <Row label="Tarikh">{formatDate(o.due_date)}</Row>
        <Row label="Cara terima">{FULFILMENT_LABELS[o.fulfilment]}</Row>
        {o.card_message && <Row label="Kad ucapan">{o.card_message}</Row>}
        <div className="flex justify-between border-t border-line-soft pt-2 text-base font-semibold">
          <span>Anggaran jumlah</span>
          <span className="text-brand">{formatRM(o.total)}</span>
        </div>
      </section>

      <section className="card space-y-4">
        <div>
          <h2 className="section-title mb-1">Langkah seterusnya</h2>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
            {deposit > 0 && (
              <li>
                Bayar deposit <span className="font-semibold text-ink">{formatRM(deposit)}</span> untuk sahkan tarikh anda.
              </li>
            )}
            <li>Hantar resit dan nombor order melalui WhatsApp.</li>
            <li>Kami sahkan harga akhir dan mula siapkan bouquet anda.</li>
          </ol>
        </div>

        {(hasBank || qr) && (
          <div className="flex flex-col gap-4 rounded-xl bg-canvas p-4 sm:flex-row sm:items-center">
            {qr && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt="QR DuitNow" className="mx-auto size-40 rounded-lg bg-white object-contain sm:mx-0" />
            )}
            {hasBank && (
              <div className="space-y-0.5 text-sm">
                <div className="eyebrow">Transfer bank</div>
                {settings.bank_name && <div className="font-medium">{settings.bank_name}</div>}
                {settings.bank_account_no && (
                  <div className="text-lg font-semibold tracking-wide select-all">{settings.bank_account_no}</div>
                )}
                {settings.bank_account_name && <div className="text-muted">{settings.bank_account_name}</div>}
              </div>
            )}
          </div>
        )}

        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className="btn w-full bg-[#1f8f4e] shadow-none hover:bg-[#187540]">
            Hantar ke WhatsApp kami
          </a>
        )}
      </section>

      <p className="text-center text-sm">
        <Link href="/katalog" className="font-medium text-brand">
          ← Kembali ke katalog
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
