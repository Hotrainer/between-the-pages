"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Message } from "../localization/messages";
import { useLocalization } from "../localization/use-localization";
import type { Note } from "./book";

export function Notes({ client, bookId, bookBusy, pending, setPending }: {
  client: SupabaseClient;
  bookId: string;
  bookBusy: boolean;
  pending: boolean;
  setPending: (value: boolean) => void;
}) {
  const { noteDate, t } = useLocalization();
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [draft, setDraft] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<Message | "">("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    async function loadNotes() {
      try {
        const { data, error } = await client.from("reading_notes").select("id,body,created_at")
          .eq("book_id", bookId).order("created_at", { ascending: false }).order("id", { ascending: false })
          .returns<Note[]>();
        if (error) throw error;
        if (active) setNotes(data);
      } catch {
        if (active) setError("loadNotesError");
      }
    }
    void loadNotes();
    return () => { active = false; };
  }, [bookId, client, reload]);

  function clearDraft() {
    setDraft("");
    setSelected(null);
  }

  async function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || !notes) return;
    setPending(true);
    setError("");
    try {
      const request = selected
        ? client.from("reading_notes").update({ body }).eq("id", selected).eq("book_id", bookId)
        : client.from("reading_notes").insert({ book_id: bookId, body });
      const { data, error } = await request.select("id,body,created_at").single<Note>();
      if (error) throw error;
      setNotes(selected ? notes.map((note) => note.id === selected ? data : note) : [data, ...notes]);
      clearDraft();
    } catch {
      setError("saveNoteError");
    } finally {
      setPending(false);
    }
  }

  async function deleteNote(id: string) {
    if (!notes || !window.confirm(t("confirmDeleteNote"))) return;
    setPending(true);
    setError("");
    try {
      const { error } = await client.from("reading_notes").delete().eq("id", id).eq("book_id", bookId).select("id").single();
      if (error) throw error;
      setNotes(notes.filter((note) => note.id !== id));
      if (selected === id) clearDraft();
    } catch {
      setError("deleteNoteError");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="note-section" aria-labelledby="notes-heading">
      <h3 id="notes-heading">{t("readingNotes")}</h3>
      {error && <p className="error" role="alert">{t(error)}</p>}
      {!notes && error && <button onClick={() => { setError(""); setReload((value) => value + 1); }}>{t("retry")}</button>}
      {!notes && !error && <p role="status">{t("loadingNotes")}</p>}
      {notes && (
        <>
          <form className="form-stack" onSubmit={saveNote}>
            <label>{t(selected ? "editNote" : "newNote")}
              <textarea rows={3} maxLength={5000} value={draft} onChange={(event) => setDraft(event.target.value)} required />
            </label>
            <div className="editor-actions">
              <button disabled={pending || bookBusy || !draft.trim()}>{t(selected ? "saveNote" : "addNote")}</button>
              {selected && <button type="button" className="quiet" disabled={pending} onClick={clearDraft}>{t("cancel")}</button>}
            </div>
          </form>
          {notes.map((note) => (
            <article className="note" key={note.id}>
              <time dateTime={note.created_at}>{noteDate.format(new Date(note.created_at))}</time>
              <p>{note.body}</p>
              <div className="editor-actions">
                <button type="button" className="quiet" disabled={pending || bookBusy} onClick={() => { setSelected(note.id); setDraft(note.body); }}>{t("editNote")}</button>
                <button type="button" className="danger" disabled={pending || bookBusy} onClick={() => void deleteNote(note.id)}>{t("deleteNote")}</button>
              </div>
            </article>
          ))}
        </>
      )}
    </section>
  );
}
