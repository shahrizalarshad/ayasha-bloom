"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLang } from "@/lib/i18n/actions";
import { useT } from "@/lib/i18n/client";
import { LANGS } from "@/lib/i18n/dict";

const LABELS = { ms: "BM", en: "EN" } as const;

/** Suis bahasa BM / EN. Disimpan dalam cookie. */
export function LangSwitch({ className = "" }: { className?: string }) {
  const { lang, t } = useT();
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <div
      role="group"
      aria-label={t.common.language}
      className={`inline-flex rounded-full border border-line bg-surface p-0.5 text-xs font-semibold ${
        pending ? "opacity-60" : ""
      } ${className}`}
    >
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={lang === l}
          disabled={pending}
          onClick={() =>
            lang !== l &&
            start(async () => {
              await setLang(l);
              router.refresh();
            })
          }
          className={`min-h-8 cursor-pointer rounded-full px-3 py-1 transition ${
            lang === l ? "bg-brand text-white" : "text-muted hover:text-ink"
          }`}
        >
          {LABELS[l]}
        </button>
      ))}
    </div>
  );
}
