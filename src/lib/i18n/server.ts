import { cookies } from "next/headers";
import { DEFAULT_LANG, DICTS, LANG_COOKIE, isLang, type Dict, type Lang } from "./dict";

/** Bahasa semasa dari cookie (lalai BM). */
export async function getLang(): Promise<Lang> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(v) ? v : DEFAULT_LANG;
}

export async function getT(): Promise<{ lang: Lang; t: Dict }> {
  const lang = await getLang();
  return { lang, t: DICTS[lang] };
}
