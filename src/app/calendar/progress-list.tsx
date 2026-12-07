import { bookCoverStyle } from "../reading-room/book-colors";
import { useLocalization } from "../localization/use-localization";

export type Progress = {
  book_id: string;
  reading_date: string;
  current_page: number;
  total_pages: number;
  book: { title: string };
};

export function ProgressList({ entries, onCorrect }: { entries: Progress[]; onCorrect?: (entry: Progress) => void }) {
  const { dayDate, percent, t } = useLocalization();
  if (entries.length === 0) return null;
  return (
    <ul className="calendar-progress">
      {entries.map((entry) => (
        <li key={entry.book_id} className="book-cover" style={bookCoverStyle(entry.book_id)}>
          <span className="calendar-book-title">{entry.book.title}</span>
          <span className="calendar-book-progress">
            {percent.format(entry.current_page / entry.total_pages)}
          </span>
          {onCorrect && (
            <button type="button" className="quiet" onClick={() => onCorrect(entry)}
              aria-label={t("correctEntryLabel", { title: entry.book.title, date: dayDate.format(new Date(entry.reading_date)) })}>{t("correctEntry")}</button>
          )}
        </li>
      ))}
    </ul>
  );
}
