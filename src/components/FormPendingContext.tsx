"use client";

import { createContext, useContext } from "react";
import { useFormStatus } from "react-dom";

export const FormPendingContext = createContext(false);

/** Pulangkan `true` sama ada borang dihantar melalui `<form action>` atau `InlineActionForm`. */
export function useIsFormPending(): boolean {
  const status = useFormStatus();
  const ctxPending = useContext(FormPendingContext);
  return status.pending || ctxPending;
}
