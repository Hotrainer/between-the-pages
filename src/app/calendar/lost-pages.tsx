import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Modal } from "../reading-room/modal";
import { useReadingClient } from "../reading-room/reading-client";
import type { Message } from "../localization/messages";
import { useLocalization } from "../localization/use-localization";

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
  const { dayDate, number, quantity, t } = useLocalization();
  const [books, setBooks] = useState<BookOption[] | null>(null);
  const [bookId, setBookId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ key: Message; pageLimit?: number } | null>(null);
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
        if (!controller.signal.aborted) setError({ key: "loadBooksError" });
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
      setError({ key: "positivePages" });
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { error } = await client.rpc("add_lost_pages", {
        target_book_id: selectedBook.id,
        target_date: date,
        pages_read: pages,
        expected_page: savedPage,
      });
      if (error) {
        const limit = error.code === "22023" && /^Adding these pages would exceed the (saved )?book length of (\d+) pages\.$/.exec(error.message);
        if (error.code === "40001") setError({ key: "lostPagesChanged" });
        else if (limit) setError({ key: limit[1] ? "exceedsSavedLength" : "exceedsBookLength", pageLimit: Number(limit[2]) });
        else if (error.code === "22023" && error.message === "Select a past day in the calendar.") setError({ key: "choosePastDay" });
        else if (error.code === "22023" && error.message === "Enter a positive number of pages.") setError({ key: "positivePages" });
        else setError({ key: "lostPagesError" });
        return;
      }
      onSave();
    } catch {
      setError({ key: "lostPagesError" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose} busy={busy}>
      <header className="dialog-heading">
        <h2 id="editor-heading">{t("lostPages")}</h2>
        <button type="button" className="quiet" onClick={onClose} disabled={busy}>{t("close")}</button>
      </header>
      <form className="form-stack" onSubmit={save}>
        <p>{dayDate.format(new Date(date))}</p>
        {!books && !error && <p role="status">{t("loadingBooks")}</p>}
        {books?.length === 0 && <p>{t("emptyShelfForPages")}</p>}
        {books && books.length > 0 && (
          <>
            <label>{t("book")}
              <select value={bookId} required disabled={busy} onChange={(event) => {
                setBookId(event.target.value);
                setError(null);
              }}>
                <option value="" disabled>{t("chooseBook")}</option>
                {books.map((book) => <option key={book.id} value={book.id}>{book.title}{book.author && ` · ${book.author}`}</option>)}
              </select>
            </label>
            {savedPage !== null && <p>{t("pageAlreadySaved", { page: number.format(savedPage) })}</p>}
            <label>{t("pagesToAdd")}
              <input key={bookId} name="pages" type="number" min="1" max="1000000" step="1" required disabled={busy} />
            </label>
            <button className="primary" disabled={busy || !bookId}>{t(busy ? "saving" : "savePages")}</button>
          </>
        )}
        {error && <p className="error" role="alert">{t(error.key, error.pageLimit ? { pages: quantity(error.pageLimit, "page") } : undefined)}</p>}
        {!books && error && <button type="button" onClick={() => {
          setError(null);
          setAttempt((value) => value + 1);
        }}>{t("retry")}</button>}
      </form>
    </Modal>
  );
}
