"use client";

import Link from "next/link";
import { useT } from "@/lib/i18n/client";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useT();
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <div className="grid size-12 place-items-center rounded-full bg-red-50 text-xl font-semibold text-red-700" aria-hidden="true">
        !
      </div>
      <h1 className="mt-4 font-serif text-[32px] leading-tight font-semibold text-ink">{t.common.errorTitle}</h1>
      <p className="mt-2 text-sm text-muted">{error.message || t.common.errorGeneric}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        <button type="button" onClick={reset} className="btn">
          {t.common.retry}
        </button>
        <Link href="/" className="btn-secondary">
          {t.common.backHome}
        </Link>
      </div>
    </div>
  );
}
