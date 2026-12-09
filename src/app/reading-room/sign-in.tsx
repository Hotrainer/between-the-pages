"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { useState } from "react";
import type { FormEvent } from "react";
import type { Message } from "../localization/messages";
import { useLocalization } from "../localization/use-localization";

export function SignIn({ client }: { client: SupabaseClient }) {
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);
  const [error, setError] = useState<Message | "">("");
  const [busy, setBusy] = useState(false);
  const { t } = useLocalization();

  function switchMode() {
    setCreatingAccount(!creatingAccount);
    setCheckEmail(false);
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const credentials = {
      email: String(fields.get("email")).trim(),
      password: String(fields.get("password")),
    };
    setBusy(true);
    setError("");
    try {
      if (creatingAccount) {
        const { data, error } = await client.auth.signUp(credentials);
        if (error?.code === "user_already_exists" || (!error && !data.session)) {
          setCheckEmail(true);
        } else if (error) {
          setError(error.code === "signup_disabled" ? "signUpDisabled"
            : error.code === "weak_password" ? "weakPassword"
            : error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit" ? "authRateLimit"
            : "signUpError");
        }
      } else {
        const { error } = await client.auth.signInWithPassword(credentials);
        if (error) setError(error.code === "invalid_credentials" ? "invalidCredentials"
          : error.code === "email_not_confirmed" ? "confirmEmailBeforeSignIn"
          : "signInError");
      }
    } catch {
      setError("signInConnectionError");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="welcome-card">
      <p className="brand">{t("brand")}</p>
      <h1>{t(creatingAccount ? "signUp" : "signInTitle")}</h1>
      {checkEmail ? (
        <p role="status">{t("checkSignUpEmail")}</p>
      ) : (
        <form className="form-stack" method="post" onSubmit={submit}>
          {creatingAccount && <p>{t("signUpApprovalHint")}</p>}
          <label>{t("email")}<input name="email" type="email" autoComplete="username" required /></label>
          <label>{t("password")}
            <input key={String(creatingAccount)} name="password" type="password"
              autoComplete={creatingAccount ? "new-password" : "current-password"}
              minLength={creatingAccount ? 8 : undefined} required />
          </label>
          {error && <p className="error" role="alert">{t(error)}</p>}
          <button className="primary" disabled={busy}>
            {t(creatingAccount ? (busy ? "signingUp" : "signUp") : (busy ? "signingIn" : "signIn"))}
          </button>
        </form>
      )}
      <div className="welcome-actions">
        <button type="button" disabled={busy} onClick={switchMode}>
          {t(creatingAccount ? "backToSignIn" : "signUp")}
        </button>
      </div>
    </main>
  );
}
