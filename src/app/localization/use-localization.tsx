"use client";

import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import { defaultLocale, getLocalization } from "./messages";

export const Localization = createContext(getLocalization(defaultLocale));

export function useLocalization() {
  return useContext(Localization);
}

export function LinkedMessage({ text, children }: { text: string; children: ReactNode }) {
  const [before, after] = text.split("{link}");
  return <>{before}{children}{after}</>;
}
