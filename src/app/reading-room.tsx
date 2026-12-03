"use client";

import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { CSSProperties, FormEvent, ReactNode } from "react";
import { downloadLibraryExport, exportLibrary } from "./export-library";

const statuses = { want: "Want to read", reading: "Reading", finished: "Finished" } as const;
const coverColors = [
  "#874b43", "#ac6548", "#9e6148", "#ad8642", "#796246", "#a45160", "#834961",
  "#715775", "#635a89", "#474e76", "#47667f", "#537988", "#467477", "#53756b",
  "#476552", "#647143", "#78804c", "#706b57", "#796357", "#615265", "#4a5158",
] as const;

function bookTextColor(background: string) {
  const [red, green, blue] = [1, 3, 5].map((offset) => {
    const channel = Number.parseInt(background.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  // Choose the higher-contrast foreground for this palette color.
  return luminance > 0.179 ? "#000" : "#fff";
}
type Status = keyof typeof statuses;
type BookFields = {
  title: string;
  author: string;
  language: string;
  total_pages: number;
  current_page: number;
  status: Status;
  rating: number | null;
  tags: string[];
};
type Book = BookFields & { id: string };
type Note = { id: string; body: string; created_at: string };
const bookColumns = "id,title,author,language,total_pages,current_page,status,rating,tags";

const ReadingClient = createContext<SupabaseClient | null>(null);

export function useReadingClient() {
  const client = useContext(ReadingClient);
  if (!client) throw new Error("The reading room requires a Supabase client.");
  return client;
}

export default function ReadingRoom({ url, publishableKey, children }: {
  url: string;
  publishableKey: string;
  children: ReactNode;
}) {
  const [client] = useState(() => createClient(url, publishableKey));
  const [userId, setUserId] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
    });
    return () => subscription.unsubscribe();
  }, [client]);

  if (userId === undefined) return <main className="welcome-card" role="status">Opening your reading room…</main>;
  if (!userId) return <SignIn client={client} />;
  return (
    <ReadingClient.Provider key={userId} value={client}>
      <RoomHeader />
      {children}
    </ReadingClient.Provider>
  );
}

function RoomHeader() {
  const client = useReadingClient();
  const pathname = usePathname();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState("");

  async function downloadExport() {
    setExporting(true);
    setError("");
    setExportStatus("");
    try {
      const data = await exportLibrary(client);
      downloadLibraryExport(data);
      setExportStatus("Export downloaded.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not export your library. Try again.");
    } finally {
      setExporting(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
    } catch {
      setError("Could not sign out. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="topbar">
        <Link href="/" className="brand">Between the Pages</Link>
        <nav className="room-nav" aria-label="Reading room">
          <Link href="/" aria-current={pathname === "/" ? "page" : undefined}>My shelf</Link>
          <Link href="/calendar" aria-current={pathname === "/calendar" ? "page" : undefined}>Calendar</Link>
        </nav>
        <div className="header-actions">
          <button onClick={() => void downloadExport()} disabled={busy || exporting}>
            {exporting ? "Exporting…" : "Export"}
          </button>
          <button className="quiet" onClick={() => void signOut()} disabled={busy || exporting}>Sign out</button>
        </div>
      </header>
      <span className="visually-hidden" role="status">{exportStatus}</span>
      {error && <p className="shelf error" role="alert">{error}</p>}
    </>
  );
}

function SignIn({ client }: { client: SupabaseClient }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const { error } = await client.auth.signInWithPassword({
        email: String(fields.get("email")).trim(),
        password: String(fields.get("password")),
      });
      if (error) setError(error.message);
    } catch {
      setError("Could not reach Supabase. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="welcome-card">
      <p className="brand">Between the Pages</p>
      <h1>Sign in to your shelf</h1>
      <form className="form-stack" onSubmit={signIn}>
        <label>Email<input name="email" type="email" autoComplete="username" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </main>
  );
}

export function ReadingShelf() {
  const client = useReadingClient();
  const [books, setBooks] = useState<Book[] | null>(null);
  const [filter, setFilter] = useState<Status | "all">("all");
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("");
  const [editor, setEditor] = useState<"new" | string | null>(null);
  const [error, setError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    async function loadShelf() {
      try {
        const collected: Book[] = [];
        const batchSize = 200;
        for (let from = 0; active; from += batchSize) {
          const { data, error } = await client.from("books")
            .select(bookColumns)
            .order("created_at", { ascending: false })
            .order("id", { ascending: false })
            .range(from, from + batchSize - 1)
            .returns<Book[]>();
          if (!active) return;
          if (error) throw error;
          collected.push(...data);
          if (data.length < batchSize) {
            setBooks(collected);
            return;
          }
        }
      } catch {
        if (active) setError("Could not load your shelf. Check your connection and try again.");
      }
    }
    void loadShelf();
    return () => { active = false; };
  }, [client, loadAttempt]);

  const shelf = books ?? [];
  const tags = [...new Set(shelf.flatMap((book) => book.tags))].sort((a, b) => a.localeCompare(b));
  const search = query.trim().toLocaleLowerCase();
  const filtered = shelf.filter((book) =>
    (filter === "all" || book.status === filter) &&
    (!tag || book.tags.includes(tag)) &&
    [book.title, book.author, book.language, ...book.tags].some((value) => value.toLocaleLowerCase().includes(search))
  );
  const currentBook = shelf.find((book) => book.id === editor);

  function saveToShelf(book: Book) {
    setBooks((previous) => {
      const current = previous ?? [];
      return current.some((item) => item.id === book.id)
        ? current.map((item) => item.id === book.id ? book : item)
        : [book, ...current];
    });
    if (editor === "new") {
      setFilter("all");
      setTag("");
      setQuery("");
    } else if (tag && !book.tags.includes(tag)) {
      setTag("");
    }
    setEditor(null);
  }

  return (
    <>
      <main className="shelf">
        <div className="shelf-heading">
          <h1>My shelf</h1>
          <button className="primary" onClick={() => setEditor("new")} disabled={!books}>Add a book</button>
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        {!books && !error && <p role="status">Loading your books…</p>}
        {!books && error && <button onClick={() => { setError(""); setLoadAttempt((attempt) => attempt + 1); }}>Retry</button>}
        {books && (
          <>
            <div className="stats">
              <div><strong>{shelf.length}</strong> Books</div>
              <div><strong>{shelf.filter((book) => book.status === "finished").length}</strong> Finished</div>
              <div><strong>{shelf.reduce((sum, book) => sum + book.current_page, 0).toLocaleString()}</strong> Pages recorded</div>
            </div>
            <div className="filters">
              <input type="search" aria-label="Search your shelf" placeholder="Search title, author, language or tag" value={query} onChange={(event) => setQuery(event.target.value)} />
              <select aria-label="Reading status" value={filter} onChange={(event) => setFilter(event.target.value as Status | "all")}>
                <option value="all">All statuses</option>
                {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <select aria-label="Filter by tag" value={tag} onChange={(event) => setTag(event.target.value)}>
                <option value="">All tags</option>
                {tags.map((value) => <option key={value}>{value}</option>)}
              </select>
            </div>
            {filtered.length ? (
              <div className="book-grid">
                {filtered.map((book) => <BookCard key={book.id} book={book} open={() => setEditor(book.id)} chooseTag={setTag} />)}
              </div>
            ) : (
              <p className="empty">{shelf.length ? "No books match these filters." : "Your shelf is empty. Add a book to get started."}</p>
            )}
          </>
        )}
      </main>
      {editor && (
        <BookEditor
          key={editor}
          client={client}
          book={currentBook}
          onClose={() => setEditor(null)}
          onSave={saveToShelf}
          onDelete={(id) => {
            const next = shelf.filter((book) => book.id !== id);
            setBooks(next);
            if (tag && !next.some((book) => book.tags.includes(tag))) setTag("");
            setEditor(null);
          }}
        />
      )}
    </>
  );
}

function BookCard({ book, open, chooseTag }: { book: Book; open: () => void; chooseTag: (tag: string) => void }) {
  const percent = Math.round(100 * book.current_page / book.total_pages);
  // The last 8 hex digits of a book's random UUID give it a stable color.
  const coverIndex = Number.parseInt(book.id.slice(-8), 16) % coverColors.length;
  const background = coverColors[coverIndex];
  const colors = { "--book-color": background, "--book-ink": bookTextColor(background) } as CSSProperties;
  return (
    <article className="book-card" style={colors}>
      <div className="book-details">
        <p className="status" data-status={book.status}>{statuses[book.status]}</p>
        <h2><button className="book-title" onClick={open}>{book.title}</button></h2>
        {(book.author || book.language) && (
          <p className="author">{[book.author, book.language].filter(Boolean).join(" · ")}</p>
        )}
      </div>
      <div className="book-progress">
        <progress value={book.current_page} max={book.total_pages} aria-label={`Reading progress for ${book.title}`} />
        <div><span>{book.current_page} / {book.total_pages} pages</span><span>{percent}%</span></div>
      </div>
      {book.rating !== null && <p className="rating" aria-label={`Rated ${book.rating} out of 5 stars`}>{"★".repeat(book.rating)}{"☆".repeat(5 - book.rating)}</p>}
      {book.tags.length > 0 && (
        <div className="tags">
          {book.tags.map((tag) => <button type="button" key={tag} onClick={() => chooseTag(tag)}>{tag}</button>)}
        </div>
      )}
      <button className="quiet book-edit" onClick={open}>Edit book and notes</button>
    </article>
  );
}

function Modal({ children, onClose, busy }: { children: ReactNode; onClose: () => void; busy: boolean }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={dialogRef} aria-labelledby="editor-heading" onCancel={(event) => {
      event.preventDefault();
      if (!busy) onClose();
    }}>
      {children}
    </dialog>
  );
}

function BookEditor({ client, book, onSave, onDelete, onClose }: {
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
        <label>Rating<select name="rating" defaultValue={book?.rating ?? ""}>
          <option value="">Unrated</option>
          {[1, 2, 3, 4, 5].map((rating) => <option key={rating} value={rating}>{rating} / 5</option>)}
        </select></label>
        <label>Tags <small>Separate tags with commas.</small><input name="tags" defaultValue={book?.tags.join(", ")} maxLength={1000} /></label>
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

function Notes({ client, bookId, bookBusy, pending, setPending }: {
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
