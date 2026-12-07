"use client";

import Link from "next/link";
import { useState } from "react";
import { LinkedMessage, useLocalization } from "../localization/use-localization";
import type { Book } from "./book";
import { BookCard } from "./book-card";
import { BookEditor } from "./book-editor";
import { useReadingClient } from "./reading-client";
import { useShelfBooks } from "./use-shelf-books";

export function ReadingShelf({ library = false }: { library?: boolean }) {
  const client = useReadingClient();
  const { locale, number, quantityLabel, t } = useLocalization();
  const { books, setBooks, loadFailed, retryLoad } = useShelfBooks(library);
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState("");
  const [editor, setEditor] = useState<"new" | string | null>(null);
  const [moved, setMoved] = useState(false);

  const collection = (books ?? []).filter((book) => (book.status === "finished") === library);
  const tags = [...new Set(collection.flatMap((book) => book.tags))].sort((a, b) => a.localeCompare(b, locale));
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
          <h1>{t(library ? "library" : "shelf")}</h1>
          {!library && <button className="primary" onClick={() => setEditor("new")} disabled={!books}>{t("addBook")}</button>}
        </div>
        {moved && (
          <p role="status">
            <LinkedMessage text={t(library ? "movedToShelf" : "movedToLibrary")}>
              <Link href={library ? "/" : "/library"}>{t(library ? "shelfDestination" : "libraryDestination")}</Link>
            </LinkedMessage>
          </p>
        )}
        {loadFailed && <p className="error" role="alert">{t(library ? "loadLibraryError" : "loadShelfError")}</p>}
        {!books && !loadFailed && <p role="status">{t("loadingBooks")}</p>}
        {!books && loadFailed && <button onClick={retryLoad}>{t("retry")}</button>}
        {books && (
          <>
            <div className="stats">
              <div><strong>{number.format(collection.length)}</strong> {library ? t("finishedCount") : quantityLabel(collection.length, "book")}</div>
              {!library && <div><strong>{number.format(books.length - collection.length)}</strong> {t("finishedCount")}</div>}
              <div><strong>{number.format(collection.reduce((sum, book) => sum + book.current_page, 0))}</strong> {t("pagesRecorded")}</div>
            </div>
            <div className="filters">
              <input type="search" aria-label={t(library ? "searchLibrary" : "searchShelf")} placeholder={t("searchBooks")} value={query} onChange={(event) => setQuery(event.target.value)} />
              <select aria-label={t("filterTag")} value={tag} onChange={(event) => setTag(event.target.value)}>
                <option value="">{t("allTags")}</option>
                {tags.map((value) => <option key={value}>{value}</option>)}
              </select>
            </div>
            {filtered.length ? (
              <div className="book-grid">
                {filtered.map((book) => <BookCard key={book.id} book={book} open={() => setEditor(book.id)} chooseTag={setTag} />)}
              </div>
            ) : (
              <p className="empty">{t(collection.length ? "noMatchingBooks" : library ? "emptyLibrary" : "emptyShelf")}</p>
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
