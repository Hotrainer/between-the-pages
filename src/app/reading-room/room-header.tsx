"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { downloadLibraryExport, exportLibrary } from "../export-library";
import { useReadingClient } from "./reading-client";

export function RoomHeader({ onOpenFontSettings }: { onOpenFontSettings: () => void }) {
  const client = useReadingClient();
  const pathname = usePathname();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState("");

  async function downloadExport() {
    setExporting(true);
    setError("");
    setExportStatus("");
    try {
      const data = await exportLibrary(client);
      downloadLibraryExport(data);
      setExportStatus("Export downloaded.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not export your library. Try again.");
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
      setError("Could not sign out. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="topbar">
        <Link href="/" className="brand">Between the Pages</Link>
        <nav className="room-nav" aria-label="Reading room">
          <Link href="/" aria-current={pathname === "/" ? "page" : undefined}>My Shelf</Link>
          <Link href="/library" aria-current={pathname === "/library" ? "page" : undefined}>My Library</Link>
          <Link href="/rating" aria-current={pathname === "/rating" ? "page" : undefined}>My Rating</Link>
          <Link href="/calendar" aria-current={pathname === "/calendar" ? "page" : undefined}>Calendar</Link>
        </nav>
        <div className="header-actions">
          <button
            type="button"
            className="quiet settings-button"
            aria-label="Font size settings"
            aria-haspopup="dialog"
            title="Font size settings"
            onClick={onOpenFontSettings}
          >
            <span aria-hidden="true">⚙︎</span>
          </button>
          <button onClick={() => void downloadExport()} disabled={busy || exporting}>
            {exporting ? "Exporting…" : "Export"}
          </button>
          <button className="quiet" onClick={() => void signOut()} disabled={busy || exporting}>Sign out</button>
        </div>
      </header>
      <span className="visually-hidden" role="status">{exportStatus}</span>
      {error && <p className="shelf error" role="alert">{error}</p>}
    </>
  );
}
