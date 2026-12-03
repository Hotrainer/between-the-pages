"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Note } from "./book";

export function Notes({ client, bookId, bookBusy, pending, setPending }: {
  client: SupabaseClient;
  bookId: string;
  bookBusy: boolean;
  pending: boolean;
  setPending: (value: boolean) => void;
}) {
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [draft, setDraft] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState("");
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
        if (active) setError("Could not load the notes.");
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
      setError("Could not save this note. Try again.");
    } finally {
      setPending(false);
    }
  }

  async function deleteNote(id: string) {
    if (!notes || !window.confirm("Delete this note?")) return;
    setPending(true);
    setError("");
    try {
      const { error } = await client.from("reading_notes").delete().eq("id", id).eq("book_id", bookId).select("id").single();
      if (error) throw error;
      setNotes(notes.filter((note) => note.id !== id));
      if (selected === id) clearDraft();
    } catch {
      setError("Could not delete this note. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="note-section" aria-labelledby="notes-heading">
      <h3 id="notes-heading">Reading notes</h3>
      {error && <p className="error" role="alert">{error}</p>}
      {!notes && error && <button onClick={() => { setError(""); setReload((value) => value + 1); }}>Retry</button>}
      {!notes && !error && <p role="status">Loading notes…</p>}
      {notes && (
        <>
          <form className="form-stack" onSubmit={saveNote}>
            <label>{selected ? "Edit note" : "New note"}
              <textarea rows={3} maxLength={5000} value={draft} onChange={(event) => setDraft(event.target.value)} required />
            </label>
            <div className="editor-actions">
              <button disabled={pending || bookBusy || !draft.trim()}>{selected ? "Save note" : "Add note"}</button>
              {selected && <button type="button" className="quiet" disabled={pending} onClick={clearDraft}>Cancel</button>}
            </div>
          </form>
          {notes.map((note) => (
            <article className="note" key={note.id}>
              <time dateTime={note.created_at}>{new Date(note.created_at).toLocaleDateString()}</time>
              <p>{note.body}</p>
              <div className="editor-actions">
                <button type="button" className="quiet" disabled={pending || bookBusy} onClick={() => { setSelected(note.id); setDraft(note.body); }}>Edit note</button>
                <button type="button" className="danger" disabled={pending || bookBusy} onClick={() => void deleteNote(note.id)}>Delete note</button>
              </div>
            </article>
          ))}
        </>
      )}
    </section>
  );
}
