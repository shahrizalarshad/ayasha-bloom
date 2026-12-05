"use client";

import { PUBLIC_CATALOG_URL } from "@/lib/catalog";
import { useActionState, useState } from "react";
import { BrandBadge } from "@/components/BrandMark";
import { InstallApp } from "@/components/InstallApp";
import { LangSwitch } from "@/components/LangSwitch";
import { useT } from "@/lib/i18n/client";
import { submitWith } from "@/lib/useFormSubmit";
import { login, type LoginState } from "./actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const { t } = useT();
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="mx-auto max-w-sm px-4 pt-6 pb-10 sm:pt-10">
      <div className="mb-10 flex items-center justify-end gap-2 sm:mb-14">
        <InstallApp />
        <LangSwitch />
      </div>
      <div className="mb-8 text-center">
        <BrandBadge className="mx-auto mb-4 size-14 shadow-md shadow-brand/20" />
        <h1 className="font-serif text-[40px] leading-none font-semibold text-brand">Ayasha Blooms</h1>
        <p className="eyebrow mt-3">{t.login.subtitle}</p>
      </div>
      <form onSubmit={submitWith(action)} className="card space-y-4 p-5 sm:p-6">
        <div>
          <label className="label" htmlFor="email">
            {t.login.email}
          </label>
          <input id="email" name="email" type="email" autoComplete="email" required className="input" />
        </div>
        <div>
          <label className="label" htmlFor="password">
            {t.login.password}
          </label>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              className="input pr-12"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? t.login.hidePassword : t.login.showPassword}
              aria-pressed={showPassword}
              aria-controls="password"
              title={showPassword ? t.login.hidePassword : t.login.showPassword}
              className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-xl text-muted transition hover:text-ink"
            >
              {showPassword ? (
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M3 3l18 18M10.6 5.1A9.8 9.8 0 0 1 12 5c5 0 8.5 4.3 9.5 7-.4 1-1.1 2.3-2.2 3.5M6.6 6.6C4.6 8 3.1 10 2.5 12c1 2.7 4.5 7 9.5 7 1.8 0 3.4-.5 4.8-1.3M9.9 9.9a3 3 0 0 0 4.2 4.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M2.5 12C3.5 9.3 7 5 12 5s8.5 4.3 9.5 7c-1 2.7-4.5 7-9.5 7s-8.5-4.3-9.5-7z" strokeLinejoin="round" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              )}
            </button>
          </div>
        </div>
        {state.error && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {state.error}
          </p>
        )}
        <button className="btn w-full" disabled={pending}>
          {pending ? t.login.submitting : t.login.submit}
        </button>
      </form>
      <p className="mt-6 text-center text-sm">
        <a href={PUBLIC_CATALOG_URL} className="inline-flex min-h-10 items-center font-medium text-muted transition hover:text-brand">
          {t.login.backToCatalog}
        </a>
      </p>
    </div>
  );
}
