"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import { bookColumns, statuses } from "./book";
import type { Book, BookFields, Status } from "./book";
import { Modal } from "./modal";
import { Notes } from "./notes";

export function BookEditor({ client, book, onSave, onDelete, onClose }: {
  client: SupabaseClient;
  book?: Book;
  onSave: (book: Book) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}) {
  const [status, setStatus] = useState<Status>(book?.status ?? "want");
  const [busy, setBusy] = useState(false);
  const [noteBusy, setNoteBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const title = String(data.get("title")).trim();
    const total = Number(data.get("total"));
    const page = status === "finished" ? total : status === "want" ? 0 : Number(data.get("page"));
    const tags = new Map<string, string>();
    for (const entry of String(data.get("tags")).split(",")) {
      const tag = entry.trim();
      if ([...tag].length > 50) {
        setError("Each tag can contain up to 50 characters.");
        return;
      }
      if (tag && !tags.has(tag.toLocaleLowerCase())) tags.set(tag.toLocaleLowerCase(), tag);
    }
    if (!title || !Number.isInteger(total) || total < 1 || total > 1000000 ||
        !Number.isInteger(page) || page < 0 || page > total || tags.size > 20) {
      setError("Enter a title, keep progress within the total page count, and use up to 20 tags.");
      return;
    }
    const fields: BookFields = {
      title,
      author: String(data.get("author")).trim(),
      language: String(data.get("language")).trim(),
      total_pages: total,
      current_page: page,
      status: page === total ? "finished" : status,
      rating: Number(data.get("rating")) || null,
      tags: [...tags.values()],
    };
    setBusy(true);
    setError("");
    try {
      const mutation = book ? client.from("books").update(fields).eq("id", book.id) : client.from("books").insert(fields);
      const { data, error } = await mutation.select(bookColumns).single<Book>();
      if (error) throw error;
      onSave(data);
    } catch {
      setError("Could not save this book. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!book || !window.confirm(`Delete “${book.title}”, its notes, and its reading history?`)) return;
    setBusy(true);
    setError("");
    try {
      const { error } = await client.from("books").delete().eq("id", book.id).select("id").single();
      if (error) throw error;
      onDelete(book.id);
    } catch {
      setError("Could not delete this book. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose} busy={busy || noteBusy}>
      <header className="dialog-heading">
        <h2 id="editor-heading">{book ? "Edit book" : "Add a book"}</h2>
        <button className="quiet" onClick={onClose} disabled={busy || noteBusy}>Close</button>
      </header>
      <form className="form-stack" onSubmit={save}>
        <label>Title<input name="title" defaultValue={book?.title} required maxLength={250} /></label>
        <label>Author<input name="author" defaultValue={book?.author} maxLength={200} /></label>
        <label>Language<input name="language" defaultValue={book?.language} maxLength={80} placeholder="e.g. Ukrainian" /></label>
        <div className="form-row">
          <label>Total pages<input name="total" type="number" min="1" max="1000000" defaultValue={book?.total_pages} required /></label>
          <label>Status<select name="status" value={status} onChange={(event) => setStatus(event.target.value as Status)}>
            {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
        </div>
        {status === "reading" && <label>Current page<input name="page" type="number" min="0" max="1000000" defaultValue={book?.status === "reading" ? book.current_page : 0} required /></label>}
        {book && <p>Saving a new page records progress for today. To fix an earlier mistake, <Link href="/calendar">open the calendar</Link> and choose “Correct entry” on the original date.</p>}
        <label>Rating<select name="rating" defaultValue={book?.rating ?? ""}>
          <option value="">Unrated</option>
          {[1, 2, 3, 4, 5].map((rating) => <option key={rating} value={rating}>{rating} / 5</option>)}
        </select></label>
        <label>Tags <small>Separate tags with commas. Use up to 20 tags of 50 characters each.</small><input name="tags" defaultValue={book?.tags.join(", ")} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="editor-actions">
          <button className="primary" disabled={busy || noteBusy}>{busy ? "Working…" : "Save book"}</button>
          {book && <button type="button" className="danger" disabled={busy || noteBusy} onClick={() => void remove()}>Delete book</button>}
        </div>
      </form>
      {book && <Notes client={client} bookId={book.id} bookBusy={busy} pending={noteBusy} setPending={setNoteBusy} />}
    </Modal>
  );
}
