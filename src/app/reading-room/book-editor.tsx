"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";
import { useState } from "react";
import type { FormEvent } from "react";
import type { Message } from "../localization/messages";
import { LinkedMessage, useLocalization } from "../localization/use-localization";
import { bookColumns, statuses } from "./book";
import type { Book, BookFields, Status } from "./book";
import { Modal } from "./modal";
import { Notes } from "./notes";
import { RatingPicker } from "./rating-picker";

export function BookEditor({ client, book, onSave, onDelete, onClose }: {
  client: SupabaseClient;
  book?: Book;
  onSave: (book: Book) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}) {
  const { t } = useLocalization();
  const [status, setStatus] = useState<Status>(book?.status ?? "want");
  const [busy, setBusy] = useState(false);
  const [noteBusy, setNoteBusy] = useState(false);
  const [error, setError] = useState<Message | "">("");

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
        setError("tagTooLong");
        return;
      }
      if (tag && !tags.has(tag.toLocaleLowerCase())) tags.set(tag.toLocaleLowerCase(), tag);
    }
    if (!title || !Number.isInteger(total) || total < 1 || total > 1000000 ||
        !Number.isInteger(page) || page < 0 || page > total || tags.size > 20) {
      setError("bookValidation");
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
      setError("saveBookError");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!book || !window.confirm(t("confirmDeleteBook", { title: book.title }))) return;
    setBusy(true);
    setError("");
    try {
      const { error } = await client.from("books").delete().eq("id", book.id).select("id").single();
      if (error) throw error;
      onDelete(book.id);
    } catch {
      setError("deleteBookError");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose} busy={busy || noteBusy}>
      <header className="dialog-heading">
        <h2 id="editor-heading">{t(book ? "editBook" : "addBook")}</h2>
        <button className="quiet" onClick={onClose} disabled={busy || noteBusy}>{t("close")}</button>
      </header>
      <form className="form-stack" onSubmit={save}>
        <label>{t("title")}<input name="title" defaultValue={book?.title} required maxLength={250} /></label>
        <label>{t("author")}<input name="author" defaultValue={book?.author} maxLength={200} /></label>
        <label>{t("language")}<input name="language" defaultValue={book?.language} maxLength={80} placeholder={t("languageExample")} /></label>
        <div className="form-row">
          <label>{t("totalPages")}<input name="total" type="number" min="1" max="1000000" defaultValue={book?.total_pages} required /></label>
          <label>{t("status")}<select name="status" value={status} onChange={(event) => setStatus(event.target.value as Status)}>
            {statuses.map((value) => <option key={value} value={value}>{t(value)}</option>)}
          </select></label>
        </div>
        {status === "reading" && <label>{t("currentPage")}<input name="page" type="number" min="0" max="1000000" defaultValue={book?.status === "reading" ? book.current_page : 0} required /></label>}
        {book && (
          <p>
            <LinkedMessage text={t("bookProgressHint")}><Link href="/calendar">{t("openCalendar")}</Link></LinkedMessage>
          </p>
        )}
        <RatingPicker initialRating={book?.rating ?? null} disabled={busy || noteBusy} />
        <label>{t("tags")} <small>{t("tagsHint")}</small><input name="tags" defaultValue={book?.tags.join(", ")} /></label>
        {error && <p className="error" role="alert">{t(error)}</p>}
        <div className="editor-actions">
          <button className="primary" disabled={busy || noteBusy}>{t(busy ? "working" : "saveBook")}</button>
          {book && <button type="button" className="danger" disabled={busy || noteBusy} onClick={() => void remove()}>{t("deleteBook")}</button>}
        </div>
      </form>
      {book && <Notes client={client} bookId={book.id} bookBusy={busy} pending={noteBusy} setPending={setNoteBusy} />}
    </Modal>
  );
}
