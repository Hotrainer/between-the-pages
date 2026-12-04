import { useEffect, useState } from "react";
import { useReadingClient } from "../reading-room/reading-client";
import { LanguageChart } from "./language-chart";
import { statisticLabels } from "./statistics-periods";
import type { StatisticsPeriod } from "./statistics-periods";

type ReaderStatistics = Record<StatisticsPeriod, number> & {
  streak_days: number;
  best_day: string | null;
  best_day_pages: number | null;
};

const recordDateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

export function PageStatistics({ today }: { today: string }) {
  const client = useReadingClient();
  const [result, setResult] = useState<ReaderStatistics | null | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function loadStatistics() {
      try {
        const { data, error } = await client.rpc("reader_statistics")
          .abortSignal(controller.signal)
          .single<ReaderStatistics>();
        if (!controller.signal.aborted) setResult(error ? null : data);
      } catch {
        if (!controller.signal.aborted) setResult(null);
      }
    }
    void loadStatistics();
    return () => controller.abort();
  }, [attempt, client, today]);

  return (
    <section className="reading-statistics" aria-labelledby="reader-statistics-heading" aria-busy={result === undefined}>
      <h2 id="reader-statistics-heading">Reader statistics</h2>
      <dl className="reading-totals reader-records">
        <div>
          <dt>Current streak</dt>
          <dd>{result ? `${result.streak_days.toLocaleString()} ${result.streak_days === 1 ? "day" : "days"}` : "—"}</dd>
        </div>
        <div>
          <dt>Most pages in a day</dt>
          <dd>{result?.best_day_pages != null
            ? `${result.best_day_pages.toLocaleString()} ${result.best_day_pages === 1 ? "page" : "pages"}`
            : result ? "No record yet" : "—"}</dd>
          {result?.best_day && (
            <dd><time dateTime={result.best_day}>{recordDateFormat.format(new Date(result.best_day))}</time></dd>
          )}
        </div>
      </dl>
      <h3 className="pages-read-heading">Pages read</h3>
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
          <p className="error" role="alert">Could not load reader statistics.</p>
          <button onClick={() => { setResult(undefined); setAttempt((value) => value + 1); }}>Retry</button>
        </div>
      )}
      <LanguageChart today={today} />
    </section>
  );
}
