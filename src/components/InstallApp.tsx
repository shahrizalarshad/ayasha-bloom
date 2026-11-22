"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "@/lib/i18n/client";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIOS() {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

function isMobile() {
  return window.matchMedia("(pointer: coarse)").matches || /Android|iPhone|iPad|iPod/.test(navigator.userAgent);
}

/**
 * Butang "Pasang app" untuk telefon.
 * Android/Chrome: guna prompt pasang sebenar. iPhone/iPad: tunjuk langkah "Tambah ke Skrin Utama".
 * Tidak dipaparkan bila sudah dibuka sebagai app, atau di komputer.
 */
const DISMISS_KEY = "install-banner-dismissed";

export function InstallApp({ className = "", variant = "button" }: { className?: string; variant?: "button" | "banner" }) {
  const { t } = useT();
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [installed, setInstalled] = useState(true);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    if (isStandalone() || !isMobile()) return;
    try {
      if (variant === "banner" && localStorage.getItem(DISMISS_KEY)) return;
    } catch {}
    setInstalled(false);
    setIos(isIOS());
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [variant]);

  useEffect(() => {
    if (!showHelp) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowHelp(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [showHelp]);

  if (installed || (!prompt && !ios)) return null;

  async function install() {
    if (prompt) {
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      if (outcome === "accepted") setInstalled(true);
      setPrompt(null);
    } else {
      setShowHelp(true);
    }
  }

  function dismiss() {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {}
    setInstalled(true);
  }

  const button = (
    <button
      type="button"
      onClick={install}
      className={`inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-brand px-4 text-xs font-semibold text-white transition hover:bg-brand-dark ${
        variant === "button" ? className : ""
      }`}
    >
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {t.pwa.install}
    </button>
  );

  return (
    <>
      {variant === "banner" ? (
        <div className={`flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 pr-2 ${className}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon-192.png" alt="" className="size-10 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold">{t.pwa.bannerTitle}</div>
            <div className="text-xs text-muted">{t.pwa.bannerText}</div>
          </div>
          {button}
          <button
            type="button"
            onClick={dismiss}
            aria-label={t.pwa.dismiss}
            className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-lg text-faint hover:bg-canvas hover:text-ink"
          >
            ×
          </button>
        </div>
      ) : (
        button
      )}

      {showHelp &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:items-center sm:p-4"
            onClick={() => setShowHelp(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="install-title"
              className="w-full max-w-md rounded-2xl border border-line bg-surface p-5 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/icons/icon-192.png" alt="" className="size-12 rounded-xl" />
                <div>
                  <h2 id="install-title" className="font-semibold">
                    {t.pwa.iosTitle}
                  </h2>
                  <p className="text-sm text-muted">{t.pwa.iosIntro}</p>
                </div>
              </div>
              <ol className="mt-4 space-y-3 text-[15px]">
                <li className="flex items-center gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand">
                    1
                  </span>
                  <span>
                    {t.pwa.iosStep1}{" "}
                    <svg
                      viewBox="0 0 24 24"
                      className="inline size-5 align-[-4px] text-[#007aff]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      aria-hidden="true"
                    >
                      <path d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand">
                    2
                  </span>
                  <span>{t.pwa.iosStep2}</span>
                </li>
                <li className="flex items-center gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand">
                    3
                  </span>
                  <span>{t.pwa.iosStep3}</span>
                </li>
              </ol>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={() => setShowHelp(false)}
                className="btn-secondary mt-5 w-full"
              >
                {t.pwa.close}
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
