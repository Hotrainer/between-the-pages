"use client";

import { useEffect, useState } from "react";
import { bookColumns, statuses } from "./book";
import type { Book, Status } from "./book";
import { BookCard } from "./book-card";
import { BookEditor } from "./book-editor";
import { useReadingClient } from "./reading-client";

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
