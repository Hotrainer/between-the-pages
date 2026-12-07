import { useEffect, useState } from "react";
import { useLocalization } from "../localization/use-localization";
import { useReadingClient } from "../reading-room/reading-client";
import { LanguageChart } from "./language-chart";
import { statisticsPeriods } from "./statistics-periods";
import type { StatisticsPeriod } from "./statistics-periods";

type ReaderStatistics = Record<StatisticsPeriod, number> & {
  streak_days: number;
  best_day: string | null;
  best_day_pages: number | null;
};

export function PageStatistics({ today }: { today: string }) {
  const client = useReadingClient();
  const { number, quantity, shortDate, t } = useLocalization();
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
      <h2 id="reader-statistics-heading">{t("readerStatistics")}</h2>
      <dl className="reading-totals reader-records">
        <div>
          <dt>{t("currentStreak")}</dt>
          <dd>{result ? quantity(result.streak_days, "day") : "—"}</dd>
        </div>
        <div>
          <dt>{t("mostPagesInDay")}</dt>
          <dd>{result?.best_day_pages != null
            ? quantity(result.best_day_pages, "page")
            : result ? t("noRecord") : "—"}</dd>
          {result?.best_day && (
            <dd><time dateTime={result.best_day}>{shortDate.format(new Date(result.best_day))}</time></dd>
          )}
        </div>
      </dl>
      <h3 className="pages-read-heading">{t("pagesRead")}</h3>
      <dl className="reading-totals">
        {statisticsPeriods.map((key) => (
          <div key={key}>
            <dt>{t(key)}</dt>
            <dd>{result ? number.format(result[key]) : "—"}</dd>
          </div>
        ))}
      </dl>
      {result === null && (
        <div className="calendar-message">
          <p className="error" role="alert">{t("loadStatisticsError")}</p>
          <button onClick={() => { setResult(undefined); setAttempt((value) => value + 1); }}>{t("retry")}</button>
        </div>
      )}
      <LanguageChart today={today} />
    </section>
  );
}
