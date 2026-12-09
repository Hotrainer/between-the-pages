"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { downloadLibraryExport, exportLibrary, LibraryExportError } from "../export-library";
import type { Message } from "../localization/messages";
import { useLocalization } from "../localization/use-localization";
import { AccountRequests } from "./account-requests";
import { useReadingClient } from "./reading-client";

export function RoomHeader({ isAdmin, onOpenSettings }: { isAdmin: boolean; onOpenSettings: () => void }) {
  const client = useReadingClient();
  const pathname = usePathname();
  const { t } = useLocalization();
  const [error, setError] = useState<Message | "">("");
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportDownloaded, setExportDownloaded] = useState(false);
  const [requestsOpen, setRequestsOpen] = useState(false);

  async function downloadExport() {
    setExporting(true);
    setError("");
    setExportDownloaded(false);
    try {
      const data = await exportLibrary(client);
      downloadLibraryExport(data);
      setExportDownloaded(true);
    } catch (error) {
      setError(error instanceof LibraryExportError ? error.messageKey : "exportError");
    } finally {
      setExporting(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      const { error } = await client.auth.signOut({ scope: "global" });
      if (error) throw error;
    } catch {
      setError("signOutError");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="topbar">
        <Link href="/" className="brand">{t("brand")}</Link>
        <nav className="room-nav" aria-label={t("readingRoom")}>
          <Link href="/" aria-current={pathname === "/" ? "page" : undefined}>{t("shelf")}</Link>
          <Link href="/library" aria-current={pathname === "/library" ? "page" : undefined}>{t("library")}</Link>
          <Link href="/rating" aria-current={pathname === "/rating" ? "page" : undefined}>{t("myRating")}</Link>
          <Link href="/calendar" aria-current={pathname === "/calendar" ? "page" : undefined}>{t("calendar")}</Link>
        </nav>
        <div className="header-actions">
          {isAdmin && <button type="button" aria-haspopup="dialog" onClick={() => setRequestsOpen(true)}>
            {t("accountRequests")}
          </button>}
          <button
            type="button"
            className="quiet settings-button"
            aria-label={t("settings")}
            aria-haspopup="dialog"
            title={t("settings")}
            onClick={onOpenSettings}
          >
            <span aria-hidden="true">⚙︎</span>
          </button>
          <button onClick={() => void downloadExport()} disabled={busy || exporting}>
            {t(exporting ? "exporting" : "export")}
          </button>
          <button className="quiet" onClick={() => void signOut()} disabled={busy || exporting}>{t("signOut")}</button>
        </div>
      </header>
      {isAdmin && requestsOpen && <AccountRequests onClose={() => setRequestsOpen(false)} />}
      <span className="visually-hidden" role="status">{exportDownloaded && t("exportDownloaded")}</span>
      {error && <p className="shelf error" role="alert">{t(error)}</p>}
    </>
  );
}
