"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";

type StaffSidebarContextValue = {
  sidebarHidden: boolean;
  setSidebarHidden: (hidden: boolean) => void;
  toggleSidebar: () => void;
};

const StaffSidebarContext = createContext<StaffSidebarContextValue>({
  sidebarHidden: false,
  setSidebarHidden: () => {},
  toggleSidebar: () => {},
});

export function StaffSidebarProvider({ children }: { children: React.ReactNode }) {
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const toggleSidebar = useCallback(() => setSidebarHidden((prev) => !prev), []);

  const value = useMemo(
    () => ({ sidebarHidden, setSidebarHidden, toggleSidebar }),
    [sidebarHidden, toggleSidebar],
  );

  return <StaffSidebarContext.Provider value={value}>{children}</StaffSidebarContext.Provider>;
}

export function useStaffSidebar() {
  return useContext(StaffSidebarContext);
}

export function PanelLeftCloseIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M9 3v18" />
      <path d="m16 15-3-3 3-3" />
    </svg>
  );
}

export function PanelLeftOpenIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect width="18" height="18" x="3" y="3" rx="2" />
      <path d="M9 3v18" />
      <path d="m14 9 3 3-3 3" />
    </svg>
  );
}
