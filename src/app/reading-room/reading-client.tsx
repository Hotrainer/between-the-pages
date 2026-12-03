"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createContext, useContext } from "react";

export const ReadingClient = createContext<SupabaseClient | null>(null);

export function useReadingClient() {
  const client = useContext(ReadingClient);
  if (!client) throw new Error("The reading room requires a Supabase client.");
  return client;
}
