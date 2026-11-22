import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Jost } from "next/font/google";
import Link from "next/link";
import { BottomNav, SideNav } from "@/components/Nav";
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
        {user && <SideNav email={user.email ?? ""} logout={logout} />}
        {user && (
          <header className="sticky top-0 z-10 border-b border-line/70 bg-canvas/90 backdrop-blur lg:hidden">
            <div className="mx-auto flex h-14 max-w-3xl items-center gap-4 px-4 sm:h-16 sm:px-6">
              <Link href="/" className="font-serif text-[22px] leading-none font-semibold text-brand">
                Ayasha Blooms
              </Link>
              <form action={logout} className="ml-auto">
                <button
                  className="grid size-9 place-items-center rounded-full bg-brand-soft text-xs font-semibold text-brand"
                  title={`Log keluar (${user.email ?? ""})`}
                  aria-label="Log keluar"
                >
                  {initials}
                </button>
              </form>
            </div>
          </header>
        )}
        <div className={user ? "lg:pl-60" : ""}>
          <main
            className={`mx-auto px-4 py-5 sm:px-6 sm:py-8 lg:px-10 lg:py-10 ${
              user ? "max-w-3xl pb-28 lg:max-w-6xl lg:pb-10" : "max-w-5xl"
            }`}
          >
            {children}
          </main>
        </div>
        {user && <BottomNav />}
      </body>
    </html>
  );
}
