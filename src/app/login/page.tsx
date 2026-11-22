"use client";

import { useActionState } from "react";
import { submitWith } from "@/lib/useFormSubmit";
import { login, type LoginState } from "./actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});

  return (
    <div className="mx-auto max-w-sm px-4 pt-16 sm:pt-24">
      <div className="mb-8 text-center">
        <h1 className="font-serif text-[40px] leading-none font-semibold text-brand">Ayasha Blooms</h1>
        <p className="eyebrow mt-3">Sistem order · log masuk staf</p>
      </div>
      <form onSubmit={submitWith(action)} className="card space-y-4 p-5 sm:p-6">
        <div>
          <label className="label" htmlFor="email">
            Emel
          </label>
          <input id="email" name="email" type="email" autoComplete="email" required className="input" />
        </div>
        <div>
          <label className="label" htmlFor="password">
            Kata laluan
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
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{state.error}</p>
        )}
        <button className="btn w-full" disabled={pending}>
          {pending ? "Sedang log masuk..." : "Log masuk"}
        </button>
      </form>
    </div>
  );
}
