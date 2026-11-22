"use client";

import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/lib/i18n/client";
import { useIsFormPending } from "./FormPendingContext";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Soalan pengesahan. */
  message: string;
  /** Label butang pengesahan (lalai: "Sahkan" / "Confirm"). */
  confirmLabel?: string;
  /** Label semasa proses menghantar. */
  pendingLabel?: string;
  /** Gaya merah untuk tindakan padam/batal. */
  destructive?: boolean;
  /** Tanya hanya bila medan borang ini ada nilai tersebut (cth. status = batal). */
  onlyIf?: { name: string; value: string };
};

/** Butang hantar borang yang membuka dialog pengesahan bertema Ayasha Blooms. */
export function ConfirmButton({
  message,
  confirmLabel,
  pendingLabel,
  destructive = false,
  onlyIf,
  onClick,
  disabled,
  children,
  ...rest
}: Props) {
  const pending = useIsFormPending();
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    cancelRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function handleTrigger(e: MouseEvent<HTMLButtonElement>) {
    onClick?.(e);
    if (e.defaultPrevented) return;
    const form = e.currentTarget.form;
    if (onlyIf && form) {
      const field = form.elements.namedItem(onlyIf.name) as HTMLInputElement | HTMLSelectElement | null;
      if (field?.value !== onlyIf.value) {
        form.requestSubmit();
        return;
      }
    }
    setOpen(true);
  }

  function close() {
    setOpen(false);
    btnRef.current?.focus();
  }

  function confirm() {
    setOpen(false);
    btnRef.current?.form?.requestSubmit();
  }

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        {...rest}
        disabled={disabled || pending}
        onClick={handleTrigger}
      >
        {pending && pendingLabel ? pendingLabel : children}
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:items-center sm:p-4"
            onClick={close}
          >
            <div
              role="alertdialog"
              aria-modal="true"
              aria-labelledby={titleId}
              className="w-full max-w-sm rounded-2xl border border-line bg-surface p-5 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <p id={titleId} className="text-[15px] leading-relaxed font-medium text-ink">
                {message}
              </p>
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button ref={cancelRef} type="button" onClick={close} className="btn-secondary">
                  {t.common.cancel}
                </button>
                <button
                  type="button"
                  onClick={confirm}
                  className={
                    destructive
                      ? "inline-flex h-12 cursor-pointer items-center justify-center rounded-xl bg-red-600 px-5 text-[15px] font-medium text-white shadow-sm transition hover:bg-red-700 active:scale-[0.98]"
                      : "btn"
                  }
                >
                  {confirmLabel ?? t.common.confirm}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
