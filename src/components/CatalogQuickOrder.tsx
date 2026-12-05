"use client";

import { useState, type ReactNode } from "react";
import {
  SHOP_INSTAGRAM_DM_URL,
  SHOP_INSTAGRAM_URL,
  catalogIgDmTemplate,
  catalogWhatsAppMessage,
} from "@/lib/catalog";
import { useT } from "@/lib/i18n/client";
import { whatsAppLink } from "@/lib/orders";

type Props = {
  productName: string;
  priceText: string;
  whatsappPhone: string;
  leadDays?: number;
  variant?: "card" | "detail" | "magazine";
  /** Magazine variant: extra element rendered first in the button row (e.g. the "Order online" link). */
  lead?: ReactNode;
};

/** Butang order pantas: WhatsApp mesej pra-isi & salin templat IG DM untuk setiap item katalog. */
export function CatalogQuickOrder({
  productName,
  priceText,
  whatsappPhone,
  leadDays,
  variant = "card",
  lead,
}: Props) {
  const { lang, t } = useT();
  const c = t.catalog;
  const [copied, setCopied] = useState(false);

  const waHref = whatsAppLink(whatsappPhone, catalogWhatsAppMessage(productName, priceText, lang, leadDays));
  const igText = catalogIgDmTemplate(productName, priceText, lang, leadDays);

  async function handleCopyIg() {
    try {
      await navigator.clipboard.writeText(igText);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = igText;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  }

  if (variant === "magazine") {
    return (
      <>
        <div className="m-actions">
          {lead}
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={c.waQuickLabel(productName)}
            className="m-btn m-btn-wa"
          >
            <WhatsAppIcon />
            <span>{c.waPreorderBtn(leadDays ?? 7)}</span>
          </a>
        </div>
        <a
          href={SHOP_INSTAGRAM_DM_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => void handleCopyIg()}
          aria-label={c.igDmLabel(productName)}
          className="m-linkbtn"
        >
          <span>{c.igDmLink}</span>
        </a>
        <span aria-live="polite" className="m-note block">
          {copied ? c.igDmCopied : ""}
        </span>
      </>
    );
  }

  if (variant === "detail") {
    return (
      <section className="card space-y-3 p-4 sm:p-5">
        <div>
          <h2 className="font-serif text-xl font-semibold text-brand">{t.publicOrder.quickOrderTitle}</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">{t.publicOrder.quickOrderSub}</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={c.waQuickLabel(productName)}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#187540] px-4 font-sans text-xs font-medium tracking-[0.12em] text-white uppercase transition hover:bg-[#125c32] active:scale-[0.98]"
          >
            <WhatsAppIcon className="size-4 shrink-0" />
            <span>{c.waQuickBtn}</span>
          </a>
          <button
            type="button"
            onClick={handleCopyIg}
            aria-live="polite"
            aria-label={c.igCopyLabel(productName)}
            className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-brand/35 bg-canvas/70 px-4 font-sans text-xs font-medium tracking-[0.12em] text-brand uppercase transition hover:border-brand hover:bg-brand-soft/60 active:scale-[0.98]"
          >
            <CopyIcon copied={copied} className="size-4 shrink-0" />
            <span>{copied ? c.igCopiedBtn : c.igCopyBtn}</span>
          </button>
        </div>
        <div className="pt-0.5 text-center">
          <a
            href={SHOP_INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-9 items-center font-sans text-xs font-medium text-muted underline-offset-4 hover:text-brand hover:underline"
          >
            {c.igOpenBtn} ↗
          </a>
        </div>
      </section>
    );
  }

  return (
    <div className="mt-3 grid grid-cols-2 gap-1.5 font-sans">
      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={c.waQuickLabel(productName)}
        className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded bg-[#187540] px-2 text-[10.5px] font-medium tracking-[0.06em] text-white uppercase transition hover:bg-[#125c32] active:scale-[0.98]"
      >
        <WhatsAppIcon className="size-3.5 shrink-0" />
        <span className="truncate">{c.waQuickBtn}</span>
      </a>
      <button
        type="button"
        onClick={handleCopyIg}
        aria-live="polite"
        aria-label={c.igCopyLabel(productName)}
        className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1 rounded border border-brand/30 bg-surface px-2 text-[10.5px] font-medium tracking-[0.06em] text-brand uppercase transition hover:border-brand hover:bg-brand-soft/60 active:scale-[0.98]"
      >
        <CopyIcon copied={copied} className="size-3.5 shrink-0" />
        <span className="truncate">{copied ? c.igCopiedBtn : c.igCopyBtn}</span>
      </button>
    </div>
  );
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12.04 2a9.93 9.93 0 0 0-8.52 15.03L2 22l5.12-1.48A9.93 9.93 0 1 0 12.04 2Zm0 18.14a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.04.88.81-2.96-.2-.31a8.22 8.22 0 1 1 6.91 3.72Zm4.51-6.15c-.25-.12-1.46-.72-1.69-.8-.22-.08-.39-.12-.55.12-.17.25-.64.8-.78.97-.14.16-.29.18-.54.06a6.75 6.75 0 0 1-1.99-1.23 7.5 7.5 0 0 1-1.38-1.72c-.14-.24-.01-.38.11-.5.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.55-1.34-.76-1.83-.2-.48-.4-.42-.55-.43h-.47c-.16 0-.43.06-.66.31-.22.25-.86.84-.86 2.06s.88 2.39 1 2.55c.13.17 1.73 2.65 4.2 3.71.59.25 1.05.4 1.4.52.59.19 1.13.16 1.55.1.47-.07 1.46-.6 1.67-1.17.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.29Z" />
    </svg>
  );
}

function CopyIcon({ copied, className }: { copied: boolean; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      aria-hidden="true"
    >
      {copied ? (
        <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <>
          <rect x="9" y="9" width="11" height="11" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </>
      )}
    </svg>
  );
}
