"use client";

import type { ButtonHTMLAttributes } from "react";
import { useT } from "@/lib/i18n/client";
import { useIsFormPending } from "./FormPendingContext";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  pendingLabel?: string;
};

/** Butang hantar borang yang automatik disable dan tunjuk status semasa pending. */
export function SubmitButton({ children, pendingLabel, disabled, ...rest }: Props) {
  const pending = useIsFormPending();
  const { t } = useT();
  return (
    <button type="submit" {...rest} disabled={disabled || pending}>
      {pending ? (pendingLabel ?? t.common.saving) : children}
    </button>
  );
}
