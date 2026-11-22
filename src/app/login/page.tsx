"use client";

import Link from "next/link";
import { useActionState } from "react";
import { BrandBadge } from "@/components/BrandMark";
import { InstallApp } from "@/components/InstallApp";
import { LangSwitch } from "@/components/LangSwitch";
import { useT } from "@/lib/i18n/client";
import { submitWith } from "@/lib/useFormSubmit";
import { login, type LoginState } from "./actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const { t } = useT();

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
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="input"
          />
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
        <Link href="/catalog" className="inline-flex min-h-10 items-center font-medium text-muted transition hover:text-brand">
          {t.login.backToCatalog}
        </Link>
      </p>
    </div>
  );
}
