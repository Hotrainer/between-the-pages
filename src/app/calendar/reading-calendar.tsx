"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useReadingClient } from "../reading-room/reading-client";

type Progress = {
  book_id: string;
  reading_date: string;
  current_page: number;
  total_pages: number;
  book: { title: string };
};

type CalendarResult = {
  month: string;
  entries: Progress[] | null;
};

type PageTotals = {
  today: number;
  this_week: number;
  this_month: number;
  year_to_date: number;
};

type StatisticsPeriod = keyof PageTotals;
type LanguagePages = { language: string | null; pages: number };

const statisticLabels: [StatisticsPeriod, string][] = [
  ["today", "Today"],
  ["this_week", "This week"],
  ["this_month", "This month"],
  ["year_to_date", "Year to date"],
];
const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const kyivDateFormat = new Intl.DateTimeFormat("en", {
  timeZone: "Europe/Kyiv",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const monthFormat = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" });
const dayFormat = new Intl.DateTimeFormat("en", { dateStyle: "full", timeZone: "UTC" });
const percentFormat = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1 });

function todayInKyiv() {
  const parts = Object.fromEntries(kyivDateFormat.formatToParts().map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function monthStart(date: Date, offset = 0) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + offset, 1));
}

function buildWeeks(month: Date, nextMonth: Date) {
  const leadingDays = (month.getUTCDay() + 6) % 7;
  const daysInMonth = new Date(nextMonth.getTime() - 1).getUTCDate();
  const weekCount = Math.ceil((leadingDays + daysInMonth) / 7);
  return Array.from({ length: weekCount }, (_, week) =>
    Array.from({ length: 7 }, (_, weekday) => {
      const day = week * 7 + weekday + 1 - leadingDays;
      return day >= 1 && day <= daysInMonth
        ? new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth(), day))
        : null;
    })
  );
}

export default function ReadingCalendar() {
  const client = useReadingClient();
  const today = todayInKyiv();
  const [month, setMonth] = useState(() => monthStart(new Date(today)));
  const [selected, setSelected] = useState<string | null>(null);
  const [result, setResult] = useState<CalendarResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const firstDay = dateKey(month);
  const nextMonth = monthStart(month, 1);
  const firstDayNextMonth = dateKey(nextMonth);
  const inCurrentMonth = firstDay <= today && today < firstDayNextMonth;

  useEffect(() => {
    const controller = new AbortController();
    async function loadHistory() {
      const entries: Progress[] = [];
      const batchSize = 200;
      try {
        for (let from = 0; !controller.signal.aborted; from += batchSize) {
          const { data, error } = await client.from("reading_history")
            .select("book_id,reading_date,current_page,total_pages,book:books!reading_history_book_owner_fkey!inner(title)")
            .gte("reading_date", firstDay)
            .lt("reading_date", firstDayNextMonth)
            .order("reading_date")
            .order("updated_at", { ascending: false })
            .order("book_id")
            .range(from, from + batchSize - 1)
            .abortSignal(controller.signal)
            .returns<Progress[]>();
          if (controller.signal.aborted) return;
          if (error) throw error;
          entries.push(...data);
          if (data.length < batchSize) {
            setResult({ month: firstDay, entries });
            return;
          }
        }
      } catch {
        if (!controller.signal.aborted) setResult({ month: firstDay, entries: null });
      }
    }
    void loadHistory();
    return () => controller.abort();
  }, [attempt, client, firstDay, firstDayNextMonth]);

  const currentResult = result?.month === firstDay ? result : null;
  const entries = currentResult?.entries ?? [];
  const byDay = new Map<string, Progress[]>();
  for (const entry of entries) {
    const items = byDay.get(entry.reading_date);
    if (items) items.push(entry);
    else byDay.set(entry.reading_date, [entry]);
  }
  const selectedDay = selected ?? (inCurrentMonth ? today : entries[0]?.reading_date ?? firstDay);
  const selectedEntries = byDay.get(selectedDay) ?? [];
  const weeks = buildWeeks(month, nextMonth);

  function moveToMonth(next: Date, selectedDay: string | null = null) {
    if (dateKey(next) !== firstDay) setResult(null);
    setMonth(next);
    setSelected(selectedDay);
  }

  return (
    <main className="shelf">
      <div className="calendar-heading">
        <h1>Reading calendar</h1>
        <p>Progress is grouped by Kyiv date.</p>
      </div>
      <PageStatistics today={today} />
      <div className="calendar-toolbar">
        <h2 id="calendar-month" aria-live="polite">{monthFormat.format(month)}</h2>
        <div className="calendar-controls" aria-label="Calendar navigation">
          <button type="button" onClick={() => moveToMonth(monthStart(month, -1))} aria-label="Previous month">‹</button>
          <button type="button" onClick={() => moveToMonth(monthStart(new Date(today)), today)}>Today</button>
          <button type="button" onClick={() => moveToMonth(nextMonth)} aria-label="Next month" disabled={inCurrentMonth}>›</button>
        </div>
      </div>
      {!currentResult && <p className="calendar-message" role="status">Loading reading history…</p>}
      {currentResult?.entries === null && (
        <div className="calendar-message">
          <p className="error" role="alert">Could not load this month’s reading history.</p>
          <button type="button" onClick={() => { setResult(null); setAttempt((value) => value + 1); }}>Retry</button>
        </div>
      )}
      <table className="calendar-table" aria-labelledby="calendar-month" aria-busy={!currentResult}>
        <thead>
          <tr>{weekdays.map((weekday) => <th key={weekday} scope="col" aria-label={weekday}>{weekday.slice(0, 3)}</th>)}</tr>
        </thead>
        <tbody>
          {weeks.map((week, weekNumber) => (
            <tr key={weekNumber}>
              {week.map((day, weekday) => {
                if (!day) return <td className="calendar-outside" key={weekday} />;
                const key = dateKey(day);
                const items = byDay.get(key) ?? [];
                return (
                  <td className="calendar-day" key={key}>
                    <time className="calendar-date" dateTime={key} aria-current={key === today ? "date" : undefined}>{day.getUTCDate()}</time>
                    <button
                      className="calendar-day-select"
                      type="button"
                      aria-label={`${dayFormat.format(day)}, ${items.length} books logged`}
                      aria-pressed={key === selectedDay}
                      aria-current={key === today ? "date" : undefined}
                      data-has-progress={items.length > 0}
                      onClick={() => setSelected(key)}
                    >{day.getUTCDate()}</button>
                    <ProgressList entries={items} />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {currentResult?.entries && (
        <>
          {entries.length === 0 && (
            <p className="calendar-message">No progress logged this month. <Link href="/">Update a book on your shelf</Link> to record your progress.</p>
          )}
          {entries.length > 0 && (
            <section className="calendar-day-detail" aria-label="Selected day">
              <h3>{dayFormat.format(new Date(selectedDay))}</h3>
              {selectedEntries.length > 0
                ? <ProgressList entries={selectedEntries} />
                : <p>No progress logged on this day.</p>}
            </section>
          )}
        </>
      )}
    </main>
  );
}

function PageStatistics({ today }: { today: string }) {
  const client = useReadingClient();
  const [result, setResult] = useState<PageTotals | null | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function loadTotals() {
      try {
        const { data, error } = await client.rpc("reading_page_statistics")
          .abortSignal(controller.signal)
          .single<PageTotals>();
        if (!controller.signal.aborted) setResult(error ? null : data);
      } catch {
        if (!controller.signal.aborted) setResult(null);
      }
    }
    void loadTotals();
    return () => controller.abort();
  }, [attempt, client, today]);

  return (
    <section className="reading-statistics" aria-labelledby="pages-read-heading" aria-busy={result === undefined}>
      <h2 id="pages-read-heading">Pages read</h2>
      <dl className="reading-totals">
        {statisticLabels.map(([key, label]) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd>{result ? result[key].toLocaleString() : "—"}</dd>
          </div>
        ))}
      </dl>
      {result === null && (
        <div className="calendar-message">
          <p className="error" role="alert">Could not load totals.</p>
          <button onClick={() => { setResult(undefined); setAttempt((value) => value + 1); }}>Retry</button>
        </div>
      )}
      <LanguageChart today={today} />
    </section>
  );
}

function LanguageChart({ today }: { today: string }) {
  const client = useReadingClient();
  const [period, setPeriod] = useState<StatisticsPeriod>("year_to_date");
  const [entries, setEntries] = useState<LanguagePages[] | null | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function loadLanguageShares() {
      try {
        const { data, error } = await client.rpc("reading_language_statistics", { period })
          .abortSignal(controller.signal)
          .returns<LanguagePages[]>();
        if (!controller.signal.aborted) setEntries(!error && Array.isArray(data) ? data : null);
      } catch {
        if (!controller.signal.aborted) setEntries(null);
      }
    }
    void loadLanguageShares();
    return () => controller.abort();
  }, [attempt, client, period, today]);

  const total = entries?.reduce((pages, entry) => pages + entry.pages, 0) ?? 0;
  return (
    <section className="language-chart" aria-labelledby="language-chart-heading" aria-busy={entries === undefined}>
      <div className="language-chart-heading">
        <h3 id="language-chart-heading">Pages by language</h3>
        <select
          aria-label="Language chart period"
          value={period}
          onChange={(event) => {
            setEntries(undefined);
            setPeriod(event.target.value as StatisticsPeriod);
          }}
        >
          {statisticLabels.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>
      {entries === undefined && <p className="chart-message" role="status">Loading language breakdown…</p>}
      {entries === null && (
        <div className="calendar-message">
          <p className="error" role="alert">Could not load the language breakdown.</p>
          <button type="button" onClick={() => { setEntries(undefined); setAttempt((value) => value + 1); }}>Retry</button>
        </div>
      )}
      {entries && total === 0 && <p className="chart-message">No pages read in this period.</p>}
      {entries && total > 0 && (
        <ul className="language-bars" aria-label="Language shares of pages read">
          {entries.map(({ language, pages }) => {
            const share = pages / total;
            return (
              <li key={language === null ? "blank" : `language:${language}`}>
                <div className="language-bar-label">
                  <span>{language ?? "Unspecified"}</span>
                  <span>{pages.toLocaleString()} {pages === 1 ? "page" : "pages"} · {percentFormat.format(share)}</span>
                </div>
                <div className="language-bar-track" aria-hidden="true">
                  <div style={{ width: `${share * 100}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function ProgressList({ entries }: { entries: Progress[] }) {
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
