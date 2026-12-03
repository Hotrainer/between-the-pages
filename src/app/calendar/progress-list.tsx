import { percentFormat } from "./calendar-format";

export type Progress = {
  book_id: string;
  reading_date: string;
  current_page: number;
  total_pages: number;
  book: { title: string };
};

export function ProgressList({ entries }: { entries: Progress[] }) {
  if (entries.length === 0) return null;
  return (
    <ul className="calendar-progress">
      {entries.map((entry) => (
        <li key={entry.book_id}>
          <span className="calendar-book-title">{entry.book.title}</span>
          <span className="calendar-book-progress">
            {percentFormat.format(entry.current_page / entry.total_pages)}
          </span>
        </li>
      ))}
    </ul>
  );
}
