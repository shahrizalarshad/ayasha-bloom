"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import type { ActionResult } from "@/lib/actionState";
import { submitWith } from "@/lib/useFormSubmit";
import { FormPendingContext } from "./FormPendingContext";

type Props = {
  action: (prev: ActionResult, formData: FormData) => Promise<ActionResult>;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  /** Sembunyikan mesej berjaya (cth. bila tindakan sudah jelas secara visual). */
  hideOk?: boolean;
  /** Posisi notis padat untuk bar/kad kecil. */
  compact?: boolean;
};

/**
 * Pembalut borang untuk Server Actions ringkas:
 * - Kekalkan input jika berlaku ralat validasi (`submitWith`)
 * - Kosongkan borang secara automatik bila berjaya (`resetOnSuccess`)
 * - Paparkan mesej ralat (`role="alert"`) dan kejayaan (`role="status"`) yang boleh dibaca pembaca skrin.
 */
export function InlineActionForm({
  action,
  children,
  className = "",
  resetOnSuccess = false,
  hideOk = false,
  compact = false,
}: Props) {
  const [state, formAction, pending] = useActionState<ActionResult, FormData>(action, {});
  const formRef = useRef<HTMLFormElement>(null);
  const [visibleOkTs, setVisibleOkTs] = useState<number | null>(null);

  useEffect(() => {
    if (!state.ok || !state.ts) return;
    if (resetOnSuccess) formRef.current?.reset();
    if (hideOk) return;
    setVisibleOkTs(state.ts);
    const id = window.setTimeout(() => setVisibleOkTs((cur) => (cur === state.ts ? null : cur)), 4000);
    return () => window.clearTimeout(id);
  }, [state.ok, state.ts, resetOnSuccess, hideOk]);

  const showOk = !pending && !hideOk && state.ok && visibleOkTs === state.ts;

  return (
    <FormPendingContext.Provider value={pending}>
      <form ref={formRef} onSubmit={submitWith(formAction)} className={className} aria-busy={pending}>
        {children}
        {state.error && (
          <p
            role="alert"
            className={
              compact
                ? "mt-1.5 text-xs text-red-700"
                : "mt-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
            }
          >
            {state.error}
          </p>
        )}
        {showOk && (
          <p
            role="status"
            aria-live="polite"
            className={
              compact
                ? "mt-1.5 text-xs font-medium text-emerald-700"
                : "mt-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
            }
          >
            {state.ok}
          </p>
        )}
      </form>
    </FormPendingContext.Provider>
  );
}
