import { cookies } from "next/headers";
import { DEFAULT_LANG, DICTS, LANG_COOKIE, isLang, type Dict, type Lang } from "./dict";

/** Current language from cookie (default EN). */
export async function getLang(): Promise<Lang> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(v) ? v : DEFAULT_LANG;
}

export async function getT(): Promise<{ lang: Lang; t: Dict }> {
  const lang = await getLang();
  return { lang, t: DICTS[lang] };
}
