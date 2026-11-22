"use client";

import { startTransition, type FormEvent } from "react";

/**
 * Hantar borang ke server action tanpa React mengosongkan semula medan
 * (form action biasa reset semua input, termasuk bila ada ralat validasi).
 */
export function submitWith(action: (formData: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => action(formData));
  };
}
