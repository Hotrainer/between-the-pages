"use client";

import { useLocalization } from "../localization/use-localization";
import { maxBookRating } from "./book";
import type { Book } from "./book";
import { bookCoverStyle } from "./book-colors";

export function BookCard({ book, open, chooseTag }: { book: Book; open: () => void; chooseTag: (tag: string) => void }) {
  const { number, percent, shortDate, t } = useLocalization();
  const progress = book.current_page / book.total_pages;
  return (
    <article className="book-card book-cover" style={bookCoverStyle(book.id)}>
      <div className="book-details">
        <p className="status" data-status={book.status}>
          {t(book.status)}
          {book.status === "finished" && (book.finished_on
            ? <> · <time dateTime={book.finished_on}>{shortDate.format(new Date(book.finished_on))}</time></>
            : <> · {t("dateUnknown")}</>)}
        </p>
        <h2><button className="book-title" onClick={open}>{book.title}</button></h2>
        {(book.author || book.language) && (
          <p className="author">{[book.author, book.language].filter(Boolean).join(" · ")}</p>
        )}
      </div>
      <div className="book-progress">
        <progress value={book.current_page} max={book.total_pages} aria-label={t("bookProgress", { title: book.title })} />
        <div><span>{t("pageProgress", { current: number.format(book.current_page), total: number.format(book.total_pages) })}</span><span>{percent.format(Math.round(progress * 100) / 100)}</span></div>
      </div>
      {book.rating !== null && (
        <p className="book-rating">
          <span aria-hidden="true">{"★".repeat(book.rating)}{"☆".repeat(maxBookRating - book.rating)}</span>
          <span>{book.rating} / {maxBookRating}</span>
        </p>
      )}
      {book.tags.length > 0 && (
        <div className="tags">
          {book.tags.map((tag) => <button type="button" key={tag} onClick={() => chooseTag(tag)}>{tag}</button>)}
        </div>
      )}
      <button className="quiet book-edit" onClick={open}>{t("editBookAndNotes")}</button>
    </article>
  );
}
