import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Modal } from "../reading-room/modal";
import { useReadingClient } from "../reading-room/reading-client";
import { dayFormat } from "./calendar-format";

type BookOption = {
  id: string;
  title: string;
  author: string;
  reading_history: { current_page: number }[];
};

export function LostPages({ date, onClose, onSave }: {
  date: string;
  onClose: () => void;
  onSave: () => void;
}) {
  const client = useReadingClient();
  const [books, setBooks] = useState<BookOption[] | null>(null);
  const [bookId, setBookId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function loadBooks() {
      const options: BookOption[] = [];
      const batchSize = 200;
      try {
        for (let from = 0; ; from += batchSize) {
          const { data, error } = await client.from("books")
            .select("id,title,author,reading_history!reading_history_book_owner_fkey(current_page)")
            .eq("reading_history.reading_date", date)
            .order("title").order("id")
            .range(from, from + batchSize - 1)
            .abortSignal(controller.signal)
            .returns<BookOption[]>();
          if (controller.signal.aborted) return;
          if (error) throw error;
          options.push(...data);
          if (data.length < batchSize) break;
        }
        setBooks(options);
        if (options.length === 1) setBookId(options[0].id);
      } catch {
        if (!controller.signal.aborted) setError("Could not load your books.");
      }
    }
    void loadBooks();
    return () => controller.abort();
  }, [client, date, attempt]);

  const selectedBook = books?.find((book) => book.id === bookId);
  const savedPage = selectedBook?.reading_history[0]?.current_page ?? null;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedBook || busy) return;
    const pages = Number(new FormData(event.currentTarget).get("pages"));
    if (!Number.isSafeInteger(pages) || pages < 1) {
      setError("Enter a positive whole number of pages.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { error } = await client.rpc("add_lost_pages", {
        target_book_id: selectedBook.id,
        target_date: date,
        pages_read: pages,
        expected_page: savedPage,
      });
      if (error) {
        if (error.code === "40001") setError("This entry changed. Close and reopen this form to see the saved progress.");
        else if (error.code === "22023") setError(error.message);
        else setError("Could not add your pages. Try again.");
        return;
      }
      onSave();
    } catch {
      setError("Could not add your pages. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose} busy={busy}>
      <header className="dialog-heading">
        <h2 id="editor-heading">Add lostpages</h2>
        <button type="button" className="quiet" onClick={onClose} disabled={busy}>Close</button>
      </header>
      <form className="form-stack" onSubmit={save}>
        <p>{dayFormat.format(new Date(date))}</p>
        {!books && !error && <p role="status">Loading your books…</p>}
        {books?.length === 0 && <p>Your shelf is empty. Add a book to log pages.</p>}
        {books && books.length > 0 && (
          <>
            <label>Book
              <select value={bookId} required disabled={busy} onChange={(event) => {
                setBookId(event.target.value);
                setError("");
              }}>
                <option value="" disabled>Choose a book</option>
                {books.map((book) => <option key={book.id} value={book.id}>{book.title}{book.author && ` · ${book.author}`}</option>)}
              </select>
            </label>
            {savedPage !== null && <p>Page {savedPage} is already saved for this day.</p>}
            <label>Pages read to add
              <input key={bookId} name="pages" type="number" min="1" max="1000000" step="1" required disabled={busy} />
            </label>
            <button className="primary" disabled={busy || !bookId}>{busy ? "Saving…" : "Save pages"}</button>
          </>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        {!books && error && <button type="button" onClick={() => {
          setError("");
          setAttempt((value) => value + 1);
        }}>Retry</button>}
      </form>
    </Modal>
  );
}
