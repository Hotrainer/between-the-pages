"use client";

import { useEffect, useState } from "react";
import { useLocalization } from "../localization/use-localization";
import { Modal } from "./modal";
import { useReadingClient } from "./reading-client";

type AccountRequest = { id: string; email: string };

export function AccountRequests({ onClose }: { onClose: () => void }) {
  const client = useReadingClient();
  const { t } = useLocalization();
  const [requests, setRequests] = useState<AccountRequest[]>();
  const [refresh, setRefresh] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [approving, setApproving] = useState(false);
  const [approvalError, setApprovalError] = useState(false);
  const [approvedEmail, setApprovedEmail] = useState("");

  useEffect(() => {
    const request = new AbortController();
    async function loadRequests() {
      try {
        const { data, error } = await client.rpc("pending_readers").abortSignal(request.signal);
        if (error) throw error;
        if (!request.signal.aborted) setRequests(data);
      } catch {
        if (!request.signal.aborted) setLoadError(true);
      }
    }
    void loadRequests();
    return () => request.abort();
  }, [client, refresh]);

  async function approve({ id, email }: AccountRequest) {
    setApproving(true);
    setApprovalError(false);
    setApprovedEmail("");
    try {
      const { error } = await client.rpc("approve_reader", { reader_id: id, reader_email: email });
      if (error) throw error;
      setRequests((previous) => previous?.filter((request) => request.id !== id));
      setApprovedEmail(email);
    } catch {
      setApprovalError(true);
    } finally {
      setApproving(false);
    }
  }

  function reloadRequests() {
    setRequests(undefined);
    setLoadError(false);
    setApprovalError(false);
    setApprovedEmail("");
    setRefresh((previous) => previous + 1);
  }

  return (
    <Modal onClose={onClose} busy={approving} labelledBy="account-requests-heading">
      <header className="dialog-heading">
        <h2 id="account-requests-heading">{t("accountRequests")}</h2>
      </header>
      <div className="form-stack">
        {loadError ? <p className="error" role="alert">{t("loadAccountRequestsError")}</p>
          : !requests ? <p role="status">{t("loadingAccountRequests")}</p>
          : requests.length === 0 ? <p>{t("noAccountRequests")}</p>
          : (
            <ul className="account-requests">
              {requests.map((request) => (
                <li key={request.id}>
                  <span>{request.email}</span>
                  <button type="button" disabled={approving} aria-label={t("approveAccountLabel", { email: request.email })}
                    onClick={() => void approve(request)}>{t("approveAccount")}</button>
                </li>
              ))}
            </ul>
          )}
        {approvalError && <p className="error" role="alert">{t("approveAccountError")}</p>}
        {approvedEmail && <p role="status">{t("accountApproved", { email: approvedEmail })}</p>}
        <div className="editor-actions">
          <button type="button" disabled={approving || (!requests && !loadError)} onClick={reloadRequests}>{t("refreshAccountRequests")}</button>
          <button type="button" className="quiet" disabled={approving} onClick={onClose}>{t("close")}</button>
        </div>
      </div>
    </Modal>
  );
}
