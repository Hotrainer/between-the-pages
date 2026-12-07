"use client";

import { useEffect, useState } from "react";
import { bookColumns } from "./book";
import type { Book } from "./book";
import { useReadingClient } from "./reading-client";

export function useShelfBooks(finishedOnly: boolean) {
  const client = useReadingClient();
  const [books, setBooks] = useState<Book[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function loadBooks() {
      try {
        const collected: Book[] = [];
        const batchSize = 200;
        for (let from = 0; !signal.aborted; from += batchSize) {
          let query = client.from("books").select(bookColumns);
          if (finishedOnly) {
            query = query.eq("status", "finished").order("finished_on", { ascending: false, nullsFirst: false });
          }
          const { data, error } = await query
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .range(from, from + batchSize - 1)
            .abortSignal(signal)
            .returns<Book[]>();
          if (signal.aborted) return;
          if (error) throw error;
          collected.push(...data);
          if (data.length < batchSize) {
            setBooks(collected);
            return;
          }
        }
      } catch {
        if (!signal.aborted) setLoadFailed(true);
      }
    }

    void loadBooks();
    return () => controller.abort();
  }, [client, finishedOnly, loadAttempt]);

  function retryLoad() {
    setLoadFailed(false);
    setLoadAttempt((attempt) => attempt + 1);
  }

  return { books, setBooks, loadFailed, retryLoad };
}
