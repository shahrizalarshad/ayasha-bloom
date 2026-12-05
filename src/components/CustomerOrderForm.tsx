"use client";

import { useActionState, useState } from "react";
import type { PublicOrderState } from "@/app/catalog/actions";
import { WRAP_COLORS, depositAmount, type CatalogAddonId } from "@/lib/catalog";
import { useT } from "@/lib/i18n/client";
import { formatDate, formatRM } from "@/lib/orders";
import { submitWith } from "@/lib/useFormSubmit";
import { BloomsBrickPill, BrandCardFlower } from "./BrandMark";
import { DatePicker } from "./DatePicker";

type Props = {
  action: (prev: PublicOrderState, formData: FormData) => Promise<PublicOrderState>;
  minDate: string;
  maxDate: string;
  closedDates: string[];
  fullDates: string[];
  price: number;
  priceFrom: boolean;
  deliveryFee: number;
  depositPercent: number;
  note: string | null;
};

type Step = 1 | 2 | 3;

export function CustomerOrderForm({
  action,
  minDate,
  maxDate,
  closedDates,
  fullDates,
  price,
  priceFrom,
  deliveryFee,
  depositPercent,
  note,
}: Props) {
  const [state, formAction, pending] = useActionState<PublicOrderState, FormData>(action, {});
  const { lang, t } = useT();
  const f = t.publicOrder;

  const [step, setStep] = useState<Step>(1);
  const [date, setDate] = useState("");
  const [fulfilment, setFulfilment] = useState<"pickup" | "hantar">("pickup");
  const [wrapMood, setWrapMood] = useState<string>("");
  const [selectedAddons, setSelectedAddons] = useState<CatalogAddonId[]>([]);
  const [cardMessage, setCardMessage] = useState("");
  const [specialNotes, setSpecialNotes] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [dateError, setDateError] = useState<string | null>(null);

  const isClosed = date !== "" && closedDates.includes(date);
  const isFull = date !== "" && fullDates.includes(date);
  const dateBlocked = isClosed || isFull;
  const total = price + (fulfilment === "pickup" ? 0 : deliveryFee);
  const deposit = depositAmount(total, depositPercent);
  const submitForm = submitWith(formAction);

  const addonOptions: { id: CatalogAddonId; label: string }[] = [
    { id: "gerbera-thumbelina", label: f.addonGerbera },
    { id: "graduation-plushie", label: f.addonPlushie },
  ];
  const selectedAddonLabels = addonOptions
    .filter((a) => selectedAddons.includes(a.id))
    .map((a) => a.label);

  function toggleAddon(id: CatalogAddonId) {
    setSelectedAddons((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const combinedDetails = [
    wrapMood ? `${f.wrapPrefix}: ${wrapMood}` : "",
    selectedAddonLabels.length > 0 ? `${f.addonsPrefix}: ${selectedAddonLabels.join(", ")}` : "",
    specialNotes.trim(),
  ]
    .filter(Boolean)
    .join("\n");

  function goToStep(target: Step) {
    if (target > 1 && (!date || dateBlocked)) {
      setDateError(f.errDate);
      setStep(1);
      return;
    }
    setDateError(null);
    setStep(target);
  }

  return (
    <form
      onSubmit={(e) => {
        if (!date || dateBlocked) {
          e.preventDefault();
          setDateError(f.errDate);
          setStep(1);
          return;
        }
        setDateError(null);
        submitForm(e);
      }}
      className="card space-y-5 p-5 sm:p-6"
    >
      <div className="space-y-3">
        <h2 className="font-serif text-2xl font-semibold">{f.title}</h2>

        {/* 3-Step Guided Stepper */}
        <div className="grid grid-cols-3 gap-1.5" role="tablist" aria-label={f.title}>
          {(
            [
              [1, f.step1],
              [2, f.step2],
              [3, f.step3],
            ] as const
          ).map(([n, label]) => {
            const current = step === n;
            const done = step > n;
            return (
              <button
                key={n}
                type="button"
                role="tab"
                aria-selected={current}
                onClick={() => goToStep(n)}
                className={`min-h-10 cursor-pointer rounded-xl px-2 text-xs font-semibold transition ${
                  current
                    ? "border border-brand/30 bg-brand-soft text-brand"
                    : done
                      ? "border border-sage/20 bg-sage-soft text-sage"
                      : "border border-line bg-canvas/60 text-muted hover:text-ink"
                }`}
              >
                {done ? "✓ " : ""}
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Medan perangkap bot */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {/* Hidden fields keep all values intact across steps */}
      <input type="hidden" name="due_date" value={date} />
      <input type="hidden" name="fulfilment" value={fulfilment} />
      <input type="hidden" name="card_message" value={cardMessage} />
      <input type="hidden" name="details" value={combinedDetails} />

      {/* STEP 1: Date & Fulfilment */}
      {step === 1 && (
        <div className="space-y-4">
          <div>
            <span className="label">{f.dueDate}</span>
            <DatePicker
              name="_due_date_picker"
              value={date}
              onChange={(iso) => {
                setDate(iso);
                setDateError(null);
              }}
              minDate={minDate}
              maxDate={maxDate}
              closedDates={closedDates}
              fullDates={fullDates}
            />
            {isClosed && (
              <p role="alert" className="mt-1.5 text-xs text-red-700">
                {f.dateClosed(formatDate(date, lang))}
              </p>
            )}
            {!isClosed && isFull && (
              <p role="alert" className="mt-1.5 text-xs text-red-700">
                {f.dateFull(formatDate(date, lang))}
              </p>
            )}
            {!dateBlocked && dateError && (
              <p role="alert" className="mt-1.5 text-xs text-red-700">
                {dateError}
              </p>
            )}
          </div>

          <fieldset>
            <legend className="label">{f.fulfilment}</legend>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["pickup", f.pickup],
                  ["hantar", deliveryFee > 0 ? `${f.delivery} (+${formatRM(deliveryFee)})` : f.delivery],
                ] as const
              ).map(([v, l]) => (
                <label
                  key={v}
                  className={`flex min-h-12 cursor-pointer items-center justify-center rounded-xl border px-3 text-center text-sm font-medium transition focus-within:ring-2 focus-within:ring-brand/30 focus-within:ring-offset-1 ${
                    fulfilment === v
                      ? "border-brand bg-brand-soft text-brand"
                      : "border-line bg-surface text-muted hover:border-brand/40"
                  }`}
                >
                  <input
                    type="radio"
                    name="_fulfilment_ui"
                    value={v}
                    checked={fulfilment === v}
                    onChange={() => setFulfilment(v)}
                    className="sr-only"
                  />
                  {l}
                </label>
              ))}
            </div>
          </fieldset>

          <button type="button" onClick={() => goToStep(2)} className="btn w-full">
            {f.continueStep2}
          </button>
        </div>
      )}

      {/* STEP 2: Wrap Swatches, Add-Ons & Live Luxury Greeting Card Preview */}
      {step === 2 && (
        <div className="space-y-4">
          <div>
            <span className="label">{f.wrapMood}</span>
            <p className="mb-2 text-xs text-muted">{f.wrapHint}</p>
            <div className="flex flex-wrap gap-2">
              {WRAP_COLORS.map((swatch) => {
                const on = wrapMood === swatch.name;
                return (
                  <button
                    key={swatch.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setWrapMood(on ? "" : swatch.name)}
                    className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-xs font-medium transition ${
                      on
                        ? "border-brand bg-brand-soft text-brand"
                        : "border-line bg-surface text-muted hover:border-brand/40 hover:text-ink"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`size-3.5 shrink-0 rounded-full ${swatch.light ? "border border-ink/25" : "border border-black/10"}`}
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <span>{swatch.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Separate Add-ons */}
          <div>
            <span className="label">{f.addonsLabel}</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {addonOptions.map((addon) => {
                const checked = selectedAddons.includes(addon.id);
                return (
                  <button
                    key={addon.id}
                    type="button"
                    aria-pressed={checked}
                    onClick={() => toggleAddon(addon.id)}
                    className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                      checked
                        ? "border-brand bg-brand-soft text-brand"
                        : "border-line bg-surface text-muted hover:border-brand/40 hover:text-ink"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`grid size-4 shrink-0 place-items-center rounded border text-[10px] ${
                        checked ? "border-brand bg-brand text-white" : "border-line bg-canvas"
                      }`}
                    >
                      {checked ? "✓" : ""}
                    </span>
                    <span className="leading-snug">{addon.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-faint">{f.addonsNote}</p>
          </div>

          {/* Live Greeting Card Mockup — Variasi 4 Storybook Brick Garden */}
          <div className="space-y-2.5">
            <div className="relative overflow-hidden rounded-2xl border border-[#e7d6da] bg-[#fdf5f6] px-5 pt-5 pb-6 text-center shadow-inner">
              <div className="text-[10px] font-medium tracking-[0.2em] text-faint uppercase">{f.cardPreviewLabel}</div>
              <div className="mt-2.5 flex justify-center">
                <BrandCardFlower className="h-16 w-16" />
              </div>
              <p className="mt-2 min-h-12 font-serif text-lg leading-snug text-ink italic whitespace-pre-wrap">
                {cardMessage.trim() ? `“${cardMessage.trim()}”` : f.cardPreviewEmpty}
              </p>
              <div className="mt-3 flex flex-col items-center gap-1">
                <span className="font-serif text-lg leading-none font-semibold text-[#881D4E]">Ayasha</span>
                <BloomsBrickPill size="xs" />
                <span className="mt-0.5 font-serif text-[11px] text-muted italic">flowers that bloom forever</span>
              </div>
              {/* Signature blind-embossed brick-stud strip & botanical green edge */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-1.5 flex justify-center gap-2.5 px-4 opacity-50"
              >
                {Array.from({ length: 14 }, (_, i) => (
                  <span key={i} className="size-1.5 rounded-full border border-[#d6c2c7] bg-white/80" />
                ))}
              </div>
              <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-[#3E7B58]" />
            </div>

            <div>
              <label className="label" htmlFor="card_message_ui">
                {f.cardMessage}
              </label>
              <textarea
                id="card_message_ui"
                rows={2}
                maxLength={500}
                value={cardMessage}
                onChange={(e) => setCardMessage(e.target.value)}
                className="input"
              />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="details_ui">
              {f.details}
            </label>
            <textarea
              id="details_ui"
              rows={2}
              maxLength={900}
              value={specialNotes}
              onChange={(e) => setSpecialNotes(e.target.value)}
              placeholder={f.detailsPlaceholder}
              className="input"
            />
          </div>

          <div className="flex gap-2">
            <button type="button" onClick={() => setStep(1)} className="btn-secondary shrink-0 px-4">
              {f.backStep}
            </button>
            <button type="button" onClick={() => goToStep(3)} className="btn flex-1">
              {f.continueStep3}
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: Contact Details, Review & Reserve */}
      {step === 3 && (
        <div className="space-y-4">
          {/* Compact Selection Summary */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-canvas/70 px-3.5 py-2.5 text-xs">
            <div className="space-y-0.5">
              <div className="font-semibold text-ink">
                {formatDate(date, lang)} · {fulfilment === "pickup" ? f.pickup : f.delivery}
              </div>
              {(wrapMood || selectedAddonLabels.length > 0 || cardMessage.trim()) && (
                <div className="text-muted">
                  {[
                    wrapMood ? `${f.wrapPrefix}: ${wrapMood}` : "",
                    selectedAddonLabels.length > 0 ? `${f.addonsPrefix}: ${selectedAddonLabels.join(", ")}` : "",
                    cardMessage.trim() ? f.cardPreviewLabel : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="min-h-9 cursor-pointer px-2 font-semibold text-brand hover:underline"
            >
              {f.editStep}
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="name">
                {f.name}
              </label>
              <input
                id="name"
                name="name"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input"
              />
            </div>
            <div>
              <label className="label" htmlFor="phone">
                {f.phone}
              </label>
              <input
                id="phone"
                name="phone"
                type="tel"
                required
                autoComplete="tel"
                placeholder="012-345 6789"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="input"
              />
            </div>
          </div>

          {fulfilment === "hantar" && (
            <div>
              <label className="label" htmlFor="address">
                {f.address}
              </label>
              <textarea
                id="address"
                name="address"
                rows={2}
                required
                autoComplete="street-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="input"
              />
            </div>
          )}

          {/* Pricing + Deposit Preview */}
          <div className="space-y-1.5 rounded-xl bg-canvas px-4 py-3.5 text-sm">
            <div className="flex justify-between">
              <span className="text-muted">{f.itemPrice}</span>
              <span>
                {priceFrom && t.common.from}
                {formatRM(price)}
              </span>
            </div>
            {fulfilment === "hantar" && (
              <div className="flex justify-between">
                <span className="text-muted">{f.deliveryFee}</span>
                <span>{deliveryFee > 0 ? `${formatRM(deliveryFee)}*` : f.feeLater}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-line pt-2 text-base font-semibold">
              <span>{f.estimate}</span>
              <span className="text-brand">{formatRM(total)}</span>
            </div>
            {deposit > 0 && (
              <div className="mt-2 flex items-center justify-between rounded-lg bg-sage-soft px-3 py-2 text-xs font-medium text-sage">
                <span>{f.depositToLock(depositPercent)}</span>
                <strong className="text-sm font-semibold">{formatRM(deposit)}</strong>
              </div>
            )}
          </div>

          <p className="text-xs leading-relaxed text-faint">
            {note ?? f.defaultNote}
            {fulfilment === "hantar" && deliveryFee > 0 && f.feeMayChange}
          </p>

          {state.error && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {state.error}
            </p>
          )}

          <div className="flex gap-2">
            <button type="button" onClick={() => setStep(2)} className="btn-secondary shrink-0 px-4">
              {f.backStep}
            </button>
            <button className="btn flex-1 bg-[#1f8f4e] shadow-none hover:bg-[#187540]" disabled={pending || dateBlocked}>
              {pending ? f.submitting : f.submit}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
