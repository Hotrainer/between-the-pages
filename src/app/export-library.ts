import type { SupabaseClient } from "@supabase/supabase-js";
import type { Message } from "./localization/messages";

export class LibraryExportError extends Error {
  constructor(readonly messageKey: Message) {
    super(messageKey);
  }
}

const exportTables = [
  {
    table: "books",
    fields: ["id", "title", "author", "language", "total_pages", "current_page", "status", "rating", "tags", "created_at", "finished_on"],
    order: ["id"],
  },
  {
    table: "reading_notes",
    fields: ["id", "book_id", "body", "created_at"],
    order: ["id"],
  },
  {
    table: "reading_history",
    fields: ["book_id", "reading_date", "start_page", "current_page", "total_pages", "updated_at"],
    order: ["reading_date", "book_id"],
  },
] as const;

export async function exportLibrary(client: SupabaseClient) {
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) throw new LibraryExportError("exportSignIn");

  const collections: Record<string, Record<string, unknown>[]> = {};
  const pageSize = 200;

  for (const { table, fields, order } of exportTables) {
    const rows: Record<string, unknown>[] = [];
    for (let from = 0; ; from += pageSize) {
      let query = client.from(table).select(fields.join(",")).eq("user_id", user.id);
      for (const column of order) query = query.order(column);
      const { data, error } = await query.range(from, from + pageSize - 1)
        .returns<Record<string, unknown>[]>();
      if (error || !data) throw new LibraryExportError("exportConnectionError");
      for (const row of data) {
        rows.push(Object.fromEntries(fields.map((field) => [field, row[field]])));
      }
      if (data.length < pageSize) break;
    }
    collections[table] = rows;
  }

  const { data: { user: currentUser }, error: sessionError } = await client.auth.getUser();
  if (sessionError || currentUser?.id !== user.id) {
    throw new LibraryExportError("exportSessionChanged");
  }

  return {
    format: "between-the-pages",
    version: 1,
    exported_at: new Date().toISOString(),
    books: collections.books,
    notes: collections.reading_notes,
    reading_history: collections.reading_history,
  };
}

export function downloadLibraryExport(data: Awaited<ReturnType<typeof exportLibrary>>) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `between-the-pages-${data.exported_at.slice(0, 10)}.json`;
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    // Keep the URL alive while the browser starts the file transfer.
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
