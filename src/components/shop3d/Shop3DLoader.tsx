"use client";

import dynamic from "next/dynamic";
import { BrandEmblem } from "@/components/BrandMark";
import { useStaffSidebar } from "@/components/StaffSidebarContext";
import type { ShopState } from "@/lib/shop3d";

function Shop3DLoadingOverlay() {
  const { sidebarHidden } = useStaffSidebar();
  return (
    <div
      className={`fixed inset-0 z-10 flex flex-col items-center justify-center bg-[#faf5f2] ${
        sidebarHidden ? "" : "top-14 bottom-14 lg:top-0 lg:bottom-0 lg:left-60"
      }`}
    >
      <BrandEmblem className="size-14 animate-pulse" />
      <p className="mt-4 font-serif text-2xl font-semibold text-brand">Ayasha Blooms · 3D Shop</p>
      <p className="mt-1 text-xs font-medium tracking-wider text-muted uppercase">Loading 3D Boutique…</p>
    </div>
  );
}

const Shop3DClient = dynamic(
  () => import("./Shop3DClient").then((mod) => mod.Shop3DClient),
  {
    ssr: false,
    loading: () => <Shop3DLoadingOverlay />,
  },
);

export function Shop3DLoader({ initialState }: { initialState: ShopState }) {
  return <Shop3DClient initialState={initialState} />;
}
