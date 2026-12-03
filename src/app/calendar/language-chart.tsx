import { useEffect, useState } from "react";
import { useReadingClient } from "../reading-room/reading-client";
import { percentFormat } from "./calendar-format";
import { statisticLabels } from "./statistics-periods";
import type { StatisticsPeriod } from "./statistics-periods";

type LanguagePages = { language: string | null; pages: number };

export function LanguageChart({ today }: { today: string }) {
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
                  <span>{language ?? "Unspecified (language not set)"}</span>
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
