"use client";

import { useRouter } from "next/navigation";
import type { MouseEvent, ReactNode } from "react";

/**
 * Baris jadual desktop yang boleh diklik penuh tanpa bergantung pada `position: relative`
 * pada `<tr>` (yang mempunyai pepijat susun atur di Safari/WebKit).
 */
export function ClickableRow({ href, children }: { href: string; children: ReactNode }) {
  const router = useRouter();

  function onClick(e: MouseEvent<HTMLTableRowElement>) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("a, button, input, select, textarea")) return;
    router.push(href);
  }

  return (
    <tr onClick={onClick} className="cursor-pointer transition hover:bg-canvas">
      {children}
    </tr>
  );
}
