import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Jost } from "next/font/google";
import Link from "next/link";
import { BottomNav, TopNav } from "@/components/Nav";
import { createClient } from "@/lib/supabase/server";
import { logout } from "./login/actions";
import "./globals.css";

const jost = Jost({ subsets: ["latin"], variable: "--font-jost", display: "swap" });
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-cormorant",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Ayasha Blooms",
  description: "Sistem order dan operasi Ayasha Blooms",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#faf7f4",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const initials = (user?.email ?? "?").slice(0, 2).toUpperCase();

  return (
    <html lang="ms" className={`${jost.variable} ${cormorant.variable}`}>
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        {user && (
          <header className="sticky top-0 z-10 border-b border-line/70 bg-canvas/90 backdrop-blur">
            <div className="mx-auto flex h-14 max-w-5xl items-center gap-4 px-4 sm:h-16 sm:px-6">
              <Link href="/" className="font-serif text-[22px] leading-none font-semibold text-brand">
                Ayasha Blooms
              </Link>
              <div className="ml-auto flex items-center gap-2">
                <TopNav />
                <form action={logout}>
                  <button
                    className="grid size-9 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand"
                    title={`Log keluar (${user.email ?? ""})`}
                    aria-label="Log keluar"
                  >
                    {initials}
                  </button>
                </form>
              </div>
            </div>
          </header>
        )}
        <main className={`mx-auto max-w-5xl px-4 py-5 sm:px-6 sm:py-8 ${user ? "pb-28 sm:pb-10" : ""}`}>
          {children}
        </main>
        {user && <BottomNav />}
      </body>
    </html>
  );
}
