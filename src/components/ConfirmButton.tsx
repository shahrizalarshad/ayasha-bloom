"use client";

import type { ButtonHTMLAttributes, MouseEvent } from "react";

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Soalan pengesahan. */
  message: string;
  /** Tanya hanya bila medan borang ini ada nilai tersebut (cth. status = batal). */
  onlyIf?: { name: string; value: string };
};

/** Butang hantar borang yang minta pengesahan dahulu. */
export function ConfirmButton({ message, onlyIf, onClick, ...rest }: Props) {
  function handle(e: MouseEvent<HTMLButtonElement>) {
    if (onlyIf) {
      const field = e.currentTarget.form?.elements.namedItem(onlyIf.name) as HTMLInputElement | HTMLSelectElement | null;
      if (field?.value !== onlyIf.value) return onClick?.(e);
    }
    if (!window.confirm(message)) {
      e.preventDefault();
      return;
    }
    onClick?.(e);
  }
  return <button {...rest} onClick={handle} />;
}
