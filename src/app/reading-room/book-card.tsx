"use client";

import type { CSSProperties } from "react";
import { statuses } from "./book";
import type { Book } from "./book";
import { bookTextColor, coverColors } from "./book-colors";

export function BookCard({ book, open, chooseTag }: { book: Book; open: () => void; chooseTag: (tag: string) => void }) {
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
