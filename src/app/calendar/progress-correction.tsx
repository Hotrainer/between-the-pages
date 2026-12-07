import { useState } from "react";
import type { FormEvent } from "react";
import { Modal } from "../reading-room/modal";
import { useReadingClient } from "../reading-room/reading-client";
import type { Message } from "../localization/messages";
import { useLocalization } from "../localization/use-localization";
import type { Progress } from "./progress-list";

export function ProgressCorrection({ entry, onSave, onClose }: {
  entry: Progress;
  onSave: () => void;
  onClose: () => void;
}) {
  const client = useReadingClient();
  const { dayDate, number, t } = useLocalization();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Message | "">("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const page = Number(new FormData(event.currentTarget).get("page"));
    if (!Number.isInteger(page) || page < 0 || page > entry.total_pages) {
      setError("validPage");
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
          ? "correctionChanged"
          : "correctionPageError");
        return;
      }
      onSave();
    } catch {
      setError("correctionError");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose} busy={busy}>
      <header className="dialog-heading">
        <h2 id="editor-heading">{t("correctReadingEntry")}</h2>
        <button type="button" className="quiet" onClick={onClose} disabled={busy}>{t("close")}</button>
      </header>
      <form className="form-stack" onSubmit={save}>
        <p>{entry.book.title} · {dayDate.format(new Date(entry.reading_date))}</p>
        <p>{t("correctEntryHint")}</p>
        <label>{t("correctPage", { total: number.format(entry.total_pages) })}
          <input name="page" type="number" min="0" max={entry.total_pages} defaultValue={entry.current_page} required />
        </label>
        {error && <p className="error" role="alert">{t(error)}</p>}
        <button className="primary" disabled={busy}>{t(busy ? "saving" : "saveCorrection")}</button>
      </form>
    </Modal>
  );
}
