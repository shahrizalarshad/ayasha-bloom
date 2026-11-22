import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Jost } from "next/font/google";
import { LangProvider } from "@/lib/i18n/client";
import { getLang } from "@/lib/i18n/server";
import "./globals.css";

const jost = Jost({ subsets: ["latin"], variable: "--font-jost", display: "swap" });
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-cormorant",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "https://ayasha-bloom-ops.vercel.app",
  ),
  title: {
    default: "Ayasha Blooms",
    template: "%s · Ayasha Blooms",
  },
  description: "Hand-built flower brick bouquets that never wilt · Ayasha Blooms",
  applicationName: "Ayasha Blooms",
  appleWebApp: { capable: true, title: "Ayasha Blooms", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/favicon-16.png", sizes: "16x16", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    siteName: "Ayasha Blooms",
    title: "Ayasha Blooms — Eternal Flower Brick Bouquets",
    description: "Hand-built flower brick bouquets that never wilt. Choose a design, pick a date, and order directly.",
    images: [{ url: "/brand/og-image.png", width: 1200, height: 630, alt: "Ayasha Blooms — Eternal Flower Brick Bouquets" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Ayasha Blooms — Eternal Flower Brick Bouquets",
    description: "Hand-built flower brick bouquets that never wilt.",
    images: ["/brand/og-image.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#7d0a4f",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} className={`${jost.variable} ${cormorant.variable}`}>
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        <LangProvider lang={lang}>{children}</LangProvider>
      </body>
    </html>
  );
}
