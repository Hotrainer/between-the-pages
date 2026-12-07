"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { bookColumns } from "./book";
import type { Book } from "./book";
import { BookCard } from "./book-card";
import { BookEditor } from "./book-editor";
import { useReadingClient } from "./reading-client";

export function ReadingShelf({ library = false }: { library?: boolean }) {
  const client = useReadingClient();
  const [books, setBooks] = useState<Book[] | null>(null);
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("");
  const [editor, setEditor] = useState<"new" | string | null>(null);
  const [error, setError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [moved, setMoved] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadBooks() {
      try {
        const collected: Book[] = [];
        const batchSize = 200;
        for (let from = 0; active; from += batchSize) {
          let query = client.from("books").select(bookColumns);
          if (library) {
            query = query.eq("status", "finished").order("finished_on", { ascending: false, nullsFirst: false });
          }
          const { data, error } = await query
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
        if (active) setError(`Could not load your ${library ? "library" : "shelf"}. Check your connection and try again.`);
      }
    }
    void loadBooks();
    return () => { active = false; };
  }, [client, library, loadAttempt]);

  const collection = (books ?? []).filter((book) => (book.status === "finished") === library);
  const tags = [...new Set(collection.flatMap((book) => book.tags))].sort((a, b) => a.localeCompare(b));
  const search = query.trim().toLocaleLowerCase();
  const filtered = collection.filter((book) =>
    (!tag || book.tags.includes(tag)) &&
    [book.title, book.author, book.language, ...book.tags].some((value) => value.toLocaleLowerCase().includes(search))
  );
  const currentBook = collection.find((book) => book.id === editor);

  function saveBook(book: Book) {
    const belongsHere = (book.status === "finished") === library;
    setBooks((previous) => {
      const current = previous ?? [];
      if (library && !belongsHere) return current.filter((item) => item.id !== book.id);
      return current.some((item) => item.id === book.id)
        ? current.map((item) => item.id === book.id ? book : item)
        : [book, ...current];
    });
    if (editor === "new") {
      setTag("");
      setQuery("");
    } else if (tag && (!belongsHere || !book.tags.includes(tag))) {
      setTag("");
    }
    setMoved(!belongsHere);
    setEditor(null);
  }

  return (
    <>
      <main className="shelf">
        <div className="shelf-heading">
          <h1>{library ? "My Library" : "My Shelf"}</h1>
          {!library && <button className="primary" onClick={() => setEditor("new")} disabled={!books}>Add a book</button>}
        </div>
        {moved && <p role="status">Moved to <Link href={library ? "/" : "/library"}>{library ? "My Shelf" : "My Library"}</Link>.</p>}
        {error && <p className="error" role="alert">{error}</p>}
        {!books && !error && <p role="status">Loading your books…</p>}
        {!books && error && <button onClick={() => { setError(""); setLoadAttempt((attempt) => attempt + 1); }}>Retry</button>}
        {books && (
          <>
            <div className="stats">
              <div><strong>{collection.length}</strong> {library ? "Finished" : "Books"}</div>
              {!library && <div><strong>{books.length - collection.length}</strong> Finished</div>}
              <div><strong>{collection.reduce((sum, book) => sum + book.current_page, 0).toLocaleString()}</strong> Pages recorded</div>
            </div>
            <div className="filters">
              <input type="search" aria-label={library ? "Search your library" : "Search your shelf"} placeholder="Search title, author, language or tag" value={query} onChange={(event) => setQuery(event.target.value)} />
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
              <p className="empty">{collection.length ? "No books match these filters." : library ? "Finished books will appear here." : "Your shelf is empty. Add a book to get started."}</p>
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
          onSave={saveBook}
          onDelete={(id) => {
            setBooks((previous) => previous?.filter((book) => book.id !== id) ?? null);
            if (tag && !collection.some((book) => book.id !== id && book.tags.includes(tag))) setTag("");
            setMoved(false);
            setEditor(null);
          }}
        />
      )}
    </>
  );
}
