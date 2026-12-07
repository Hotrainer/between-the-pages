import { cookies } from "next/headers";
import { defaultLocale, getLocale, localeCookie, translate } from "./messages";
import type { Message } from "./messages";

export async function getBrowserLocale() {
  return getLocale((await cookies()).get(localeCookie)?.value) ?? defaultLocale;
}

export async function localizedPageMetadata(title: Message) {
  const locale = await getBrowserLocale();
  return { title: translate(locale, title) };
}
