"use client";

import { useActionState } from "react";
import { submitWith } from "@/lib/useFormSubmit";
import { login, type LoginState } from "./actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});

  return (
    <div className="mx-auto mt-16 max-w-sm">
      <h1 className="mb-1 text-center text-2xl font-semibold text-rose-700">Ayasha Bloom</h1>
      <p className="mb-6 text-center text-sm text-slate-500">Log masuk staf</p>
      <form onSubmit={submitWith(action)} className="card space-y-4">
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
        {state.error && <p className="text-sm text-rose-700">{state.error}</p>}
        <button className="btn w-full" disabled={pending}>
          {pending ? "Sedang log masuk..." : "Log masuk"}
        </button>
      </form>
    </div>
  );
}
