"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useLocalization } from "../localization/use-localization";
import { useReadingClient } from "./reading-client";

type Access = "pending" | "reader" | "admin" | "error";

export function ReadingAccess({ children }: { children: (isAdmin: boolean) => ReactNode }) {
  const client = useReadingClient();
  const { t } = useLocalization();
  const [access, setAccess] = useState<Access>();
  const [check, setCheck] = useState(0);
  const [checking, setChecking] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);

  useEffect(() => {
    const request = new AbortController();
    async function checkAccess() {
      try {
        const { data, error } = await client.rpc("reading_access").abortSignal(request.signal);
        if (error) throw error;
        if (data !== "pending" && data !== "reader" && data !== "admin") throw new Error("Unknown reading access status.");
        if (!request.signal.aborted) setAccess(data);
      } catch {
        if (!request.signal.aborted) setAccess("error");
      } finally {
        if (!request.signal.aborted) setChecking(false);
      }
    }
    void checkAccess();
    return () => request.abort();
  }, [client, check]);

  async function signOut() {
    setSigningOut(true);
    setSignOutError(false);
    try {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
    } catch {
      setSignOutError(true);
    } finally {
      setSigningOut(false);
    }
  }

  if (!access) return <main className="welcome-card" role="status">{t("openingRoom")}</main>;
  if (access === "reader" || access === "admin") return children(access === "admin");

  return (
    <main className="welcome-card">
      <p className="brand">{t("brand")}</p>
      {access === "pending" ? (
        <>
          <h1>{t("pendingApproval")}</h1>
          <p>{t("pendingApprovalHint")}</p>
        </>
      ) : <p className="error" role="alert">{t("checkApprovalError")}</p>}
      {signOutError && <p className="error" role="alert">{t("signOutError")}</p>}
      <div className="welcome-actions">
        <button type="button" className="primary" disabled={checking || signingOut} onClick={() => {
          setChecking(true);
          setCheck((previous) => previous + 1);
        }}>
          {t(checking ? "checkingApproval" : access === "pending" ? "checkApproval" : "retry")}
        </button>
        <button type="button" className="quiet" disabled={signingOut} onClick={() => void signOut()}>{t("signOut")}</button>
      </div>
    </main>
  );
}
