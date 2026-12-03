import { useEffect, useState } from "react";
import { useReadingClient } from "../reading-room/reading-client";
import { LanguageChart } from "./language-chart";
import { statisticLabels } from "./statistics-periods";
import type { StatisticsPeriod } from "./statistics-periods";

type PageTotals = Record<StatisticsPeriod, number>;

export function PageStatistics({ today }: { today: string }) {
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
