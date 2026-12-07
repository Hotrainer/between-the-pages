"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { bookCoverColor } from "../reading-room/book-colors";
import { useReadingClient } from "../reading-room/reading-client";
import { LinkedMessage, useLocalization } from "../localization/use-localization";
import { LostPages } from "./lost-pages";
import { PageStatistics } from "./page-statistics";
import { ProgressList } from "./progress-list";
import { ProgressCorrection } from "./progress-correction";
import type { Progress } from "./progress-list";

type CalendarResult = {
  month: string;
  entries: Progress[] | null;
};

// 2024-01-01 was a Monday. Use this fixed week to get localized weekday labels.
const weekdays = Array.from({ length: 7 }, (_, index) => new Date(Date.UTC(2024, 0, index + 1)));
const kyivDateFormat = new Intl.DateTimeFormat("en", {
  timeZone: "Europe/Kyiv",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function todayInKyiv() {
  const parts = Object.fromEntries(kyivDateFormat.formatToParts(Date.now()).map(({ type, value }) => [type, value]));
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
  const { dayDate, monthDate, number, quantity, shortWeekday, weekday, t } = useLocalization();
  const [today, setToday] = useState(todayInKyiv);
  const [month, setMonth] = useState(() => monthStart(new Date(today)));
  const [selectedDay, setSelectedDay] = useState<string | null>(today);
  const [result, setResult] = useState<CalendarResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [correcting, setCorrecting] = useState<Progress | null>(null);
  const [addingDay, setAddingDay] = useState<string | null>(null);
  const firstDay = dateKey(month);
  const nextMonth = monthStart(month, 1);
  const firstDayNextMonth = dateKey(nextMonth);
  const inCurrentMonth = firstDay <= today && today < firstDayNextMonth;

  useEffect(() => {
    const refreshToday = () => setToday(todayInKyiv());
    const timer = window.setInterval(refreshToday, 60_000);
    window.addEventListener("focus", refreshToday);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshToday);
    };
  }, []);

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
            .gt("current_page", 0)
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
  const selectedEntries = selectedDay ? byDay.get(selectedDay) ?? [] : [];
  const weeks = buildWeeks(month, nextMonth);

  const addLostPages = selectedDay && selectedDay < today && (
    <button type="button" onClick={() => setAddingDay(selectedDay)}>{t("lostPages")}</button>
  );

  function refreshProgress() {
    setAddingDay(null);
    setCorrecting(null);
    setResult(null);
    setAttempt((value) => value + 1);
  }

  function moveToMonth(next: Date, selection: string | null = null) {
    if (dateKey(next) !== firstDay) setResult(null);
    setMonth(next);
    setSelectedDay(selection);
  }

  function goToToday() {
    const currentDay = todayInKyiv();
    setToday(currentDay);
    moveToMonth(monthStart(new Date(currentDay)), currentDay);
  }

  return (
    <main className="shelf">
      <div className="calendar-heading">
        <h1>{t("readingCalendarHeading")}</h1>
        <p>{t("kyivDates")}</p>
      </div>
      <PageStatistics key={attempt} today={today} />
      <div className="calendar-toolbar">
        <h2 id="calendar-month" aria-live="polite">{monthDate.format(month)}</h2>
        <div className="calendar-controls" aria-label={t("calendarNavigation")}>
          <button type="button" onClick={() => moveToMonth(monthStart(month, -1))} aria-label={t("previousMonth")}>‹</button>
          <button type="button" onClick={goToToday} disabled={inCurrentMonth && selectedDay === today}>{t("today")}</button>
          <button type="button" onClick={() => moveToMonth(nextMonth)} aria-label={t("nextMonth")} disabled={inCurrentMonth}>›</button>
        </div>
      </div>
      {!currentResult && <p className="calendar-message" role="status">{t("loadingHistory")}</p>}
      {currentResult?.entries === null && (
        <div className="calendar-message">
          <p className="error" role="alert">{t("loadHistoryError")}</p>
          <button type="button" onClick={() => { setResult(null); setAttempt((value) => value + 1); }}>{t("retry")}</button>
        </div>
      )}
      <table className="calendar-table" aria-labelledby="calendar-month" aria-busy={!currentResult}>
        <thead>
          <tr>
            {weekdays.map((day) => (
              <th key={day.getUTCDate()} scope="col" aria-label={weekday.format(day)}>{shortWeekday.format(day)}</th>
            ))}
          </tr>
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
                    <button
                      className="calendar-day-select"
                      type="button"
                      aria-label={t("loggedBooks", { date: dayDate.format(day), books: quantity(items.length, "book") })}
                      aria-pressed={key === selectedDay}
                      aria-current={key === today ? "date" : undefined}
                      onClick={() => setSelectedDay(key)}
                    >
                      {number.format(day.getUTCDate())}
                      {items.length > 0 && (
                        <span className="calendar-cover-marks" aria-hidden="true">
                          {items.map(({ book_id }) => (
                            <span key={book_id} style={{ backgroundColor: bookCoverColor(book_id) }} />
                          ))}
                        </span>
                      )}
                    </button>
                    {key === selectedDay && addLostPages && <div className="calendar-day-action">{addLostPages}</div>}
                    <ProgressList entries={items} onCorrect={key === selectedDay ? setCorrecting : undefined} />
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
            <p className="calendar-message">
              <LinkedMessage text={t("emptyMonth")}><Link href="/">{t("updateShelfBook")}</Link></LinkedMessage>
            </p>
          )}
          {selectedDay && (
            <section className="calendar-day-detail" aria-label={t("selectedDay")}>
              <h3>{dayDate.format(new Date(selectedDay))}</h3>
              {addLostPages}
              {selectedEntries.length > 0
                ? <ProgressList entries={selectedEntries} onCorrect={setCorrecting} />
                : <p>{t("emptyDay")}</p>}
            </section>
          )}
        </>
      )}
      {addingDay && <LostPages date={addingDay} onClose={() => setAddingDay(null)} onSave={refreshProgress} />}
      {correcting && <ProgressCorrection entry={correcting} onClose={() => setCorrecting(null)} onSave={refreshProgress} />}
    </main>
  );
}
