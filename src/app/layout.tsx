import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { logout } from "./login/actions";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ayasha Bloom",
  description: "Sistem order dan operasi Ayasha Bloom",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#be185d",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <html lang="ms">
      <body className="min-h-screen bg-rose-50/40 text-slate-900 antialiased">
        {user && (
          <header className="sticky top-0 z-10 border-b border-rose-100 bg-white/90 backdrop-blur">
            <nav className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 text-sm whitespace-nowrap sm:gap-4">
              <Link href="/" className="font-semibold text-rose-700">
                <span className="sm:hidden">AB</span>
                <span className="hidden sm:inline">Ayasha Bloom</span>
              </Link>
              <Link href="/" className="text-slate-600 hover:text-slate-900">
                Hari ini
              </Link>
              <Link href="/orders" className="text-slate-600 hover:text-slate-900">
                Order
              </Link>
              <Link
                href="/orders/new"
                className="rounded-md bg-rose-600 px-3 py-1.5 font-medium text-white hover:bg-rose-700"
              >
                + <span className="hidden sm:inline">Order baru</span>
                <span className="sm:hidden">Baru</span>
              </Link>
              <form action={logout} className="ml-auto">
                <button className="text-slate-500 hover:text-slate-900" title={user.email ?? ""}>
                  Log keluar
                </button>
              </form>
            </nav>
          </header>
        )}
        <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
