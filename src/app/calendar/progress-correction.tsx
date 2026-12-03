import { useState } from "react";
import type { FormEvent } from "react";
import { Modal } from "../reading-room/modal";
import { useReadingClient } from "../reading-room/reading-client";
import { dayFormat } from "./calendar-format";
import type { Progress } from "./progress-list";

export function ProgressCorrection({ entry, onSave, onClose }: {
  entry: Progress;
  onSave: () => void;
  onClose: () => void;
}) {
  const client = useReadingClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const page = Number(new FormData(event.currentTarget).get("page"));
    if (!Number.isInteger(page) || page < 0 || page > entry.total_pages) {
      setError("Enter a page within the total page count.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { error } = await client.rpc("correct_reading_entry", {
        target_book_id: entry.book_id,
        target_date: entry.reading_date,
        corrected_page: page,
        expected_page: entry.current_page,
      });
      if (error) {
        setError(error.code === "40001"
          ? "This entry changed. Close this form, reload the calendar, and try again."
          : "Could not correct this entry. Check the page count and try again.");
        return;
      }
      onSave();
    } catch {
      setError("Could not correct this entry. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose} busy={busy}>
      <header className="dialog-heading">
        <h2 id="editor-heading">Correct reading entry</h2>
        <button type="button" className="quiet" onClick={onClose} disabled={busy}>Close</button>
      </header>
      <form className="form-stack" onSubmit={save}>
        <p>{entry.book.title} · {dayFormat.format(new Date(entry.reading_date))}</p>
        <p>Replace the page saved on this date. Reading totals will be recalculated. If this is the latest entry, the book’s current page will also change.</p>
        <label>Correct page (of {entry.total_pages})
          <input name="page" type="number" min="0" max={entry.total_pages} defaultValue={entry.current_page} required />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? "Saving…" : "Save correction"}</button>
      </form>
    </Modal>
  );
}
