"use client";

import { createContext, useContext } from "react";
import { DEFAULT_LANG, DICTS, type Dict, type Lang } from "./dict";

const LangContext = createContext<Lang>(DEFAULT_LANG);

export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export function useT(): { lang: Lang; t: Dict } {
  const lang = useContext(LangContext);
  return { lang, t: DICTS[lang] };
}
