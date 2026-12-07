"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { finishedDateFormat, maxBookRating } from "../reading-room/book";
import type { Book } from "../reading-room/book";
import { Modal } from "../reading-room/modal";
import { RatingPicker } from "../reading-room/rating-picker";
import { useReadingClient } from "../reading-room/reading-client";
import { useShelfBooks } from "../reading-room/use-shelf-books";

const defaultFilters = { year: "", tag: "", language: "", author: "", rating: "" };

function normalize(value: string) {
  return value.trim().toLowerCase();
}

function filterOptions(values: string[]) {
  const options = new Map<string, string>();
  for (const value of values) {
    const key = normalize(value);
    if (key && !options.has(key)) options.set(key, value.trim());
  }
  return [...options].sort(([, first], [, second]) => first.localeCompare(second));
}

export function MyRating() {
  const { books, setBooks, loadFailed, retryLoad } = useShelfBooks(true);
  const [filters, setFilters] = useState(defaultFilters);
  const [editing, setEditing] = useState<Book | null>(null);
  const finished = books ?? [];
  const years = [...new Set(finished.flatMap((book) => book.finished_on ? [book.finished_on.slice(0, 4)] : []))].sort((a, b) => Number(b) - Number(a));
  const filterFields = [
    { name: "year", label: "Completion year", all: "All time", options: years.map((year) => [year, year]) },
    { name: "tag", label: "Tag", all: "All tags", options: filterOptions(finished.flatMap((book) => book.tags)) },
    { name: "language", label: "Language", all: "All languages", options: filterOptions(finished.map((book) => book.language)) },
    { name: "author", label: "Author", all: "All authors", options: filterOptions(finished.map((book) => book.author)) },
    { name: "rating", label: "Rating", all: "All ratings", options: [["best", "Highest rated only"], ["unrated", "Unrated only"]] },
  ] as const;

  const ranked = finished.filter((book) => (
    (!filters.year || book.finished_on?.startsWith(`${filters.year}-`)) &&
    (!filters.tag || book.tags.some((tag) => normalize(tag) === filters.tag)) &&
    (!filters.language || normalize(book.language) === filters.language) &&
    (!filters.author || normalize(book.author) === filters.author)
  )).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));

  const bestRating = ranked[0]?.rating ?? null;
  const visible = ranked.filter((book) => {
    if (filters.rating === "best") return bestRating !== null && book.rating === bestRating;
    if (filters.rating === "unrated") return book.rating === null;
    return true;
  });

  function saveRating(id: string, rating: Book["rating"]) {
    setBooks((previous) => previous?.map((book) => book.id === id ? { ...book, rating } : book) ?? null);
    setEditing(null);
  }

  return (
    <main className="shelf">
      <div className="shelf-heading"><h1>My Rating</h1></div>
      {!books && !loadFailed && <p role="status">Loading your finished books…</p>}
      {loadFailed && (
        <>
          <p className="error" role="alert">Could not load your finished books. Check your connection and try again.</p>
          <button type="button" onClick={retryLoad}>Retry</button>
        </>
      )}
      {books?.length === 0 && <p className="empty">Finished books will appear here.</p>}
      {finished.length > 0 && (
        <>
          <div className="rating-filters">
            {filterFields.map(({ name, label, all, options }) => (
              <label key={name}>
                {label}
                <select value={filters[name]} onChange={(event) => setFilters({ ...filters, [name]: event.target.value })}>
                  <option value="">{all}</option>
                  {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
            ))}
          </div>
          <div className="rating-summary">
            <p role="status">{visible.length} {visible.length === 1 ? "book" : "books"}</p>
            {Object.values(filters).some(Boolean) && (
              <button type="button" className="quiet" onClick={() => setFilters(defaultFilters)}>Clear filters</button>
            )}
          </div>
          {visible.length > 0 ? (
            <ul className="rating-list">
              {visible.map((book) => (
                <li className="rating-entry" key={book.id}>
                  <div className="book-details">
                    <h2>{book.title}</h2>
                    <p className="rating-book-details">
                      {[book.author, book.language].filter(Boolean).map((value, index) => (
                        <span key={index}>{value}</span>
                      ))}
                      {book.finished_on ? (
                        <time dateTime={book.finished_on}>{finishedDateFormat.format(new Date(book.finished_on))}</time>
                      ) : <span>Completion date unknown</span>}
                    </p>
                    {book.tags.length > 0 && (
                      <div className="tags">
                        {book.tags.map((tag) => (
                          <button type="button" key={tag} onClick={() => setFilters({ ...filters, tag: normalize(tag) })}>{tag}</button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="rating-entry-action">
                    {book.rating === null ? <p className="rating-unrated">Unrated</p> : (
                      <p className="book-rating">
                        <span aria-hidden="true">{"★".repeat(book.rating)}{"☆".repeat(maxBookRating - book.rating)}</span>
                        <span>{book.rating} / {maxBookRating}</span>
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditing(book)}
                      aria-label={`${book.rating === null ? "Rate book" : "Edit rating"} for ${book.title}`}
                    >
                      {book.rating === null ? "Rate book" : "Edit rating"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="empty">No books match these filters.</p>}
        </>
      )}
      {editing && <RatingDialog book={editing} onClose={() => setEditing(null)} onSave={saveRating} />}
    </main>
  );
}

function RatingDialog({ book, onClose, onSave }: {
  book: Book;
  onClose: () => void;
  onSave: (id: string, rating: Book["rating"]) => void;
}) {
  const client = useReadingClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const rating = Number(new FormData(event.currentTarget).get("rating")) || null;
    setBusy(true);
    setError("");
    try {
      const { data, error } = await client.from("books")
        .update({ rating })
        .eq("id", book.id)
        .eq("status", "finished")
        .select("id,rating")
        .single<Pick<Book, "id" | "rating">>();
      if (error) throw error;
      onSave(data.id, data.rating);
    } catch {
      setError("Could not save this rating. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose} busy={busy} labelledBy="rating-heading">
      <header className="dialog-heading">
        <h2 id="rating-heading">{book.title}</h2>
        <button type="button" className="quiet" onClick={onClose} disabled={busy}>Close</button>
      </header>
      <form className="form-stack" onSubmit={save}>
        <RatingPicker initialRating={book.rating} disabled={busy} />
        {error && <p className="error" role="alert">{error}</p>}
        <div className="editor-actions">
          <button type="submit" className="primary" disabled={busy}>{busy ? "Saving…" : "Save rating"}</button>
        </div>
      </form>
    </Modal>
  );
}
