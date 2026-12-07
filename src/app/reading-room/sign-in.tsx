"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { useState } from "react";
import type { FormEvent } from "react";
import type { Message } from "../localization/messages";
import { useLocalization } from "../localization/use-localization";

export function SignIn({ client }: { client: SupabaseClient }) {
  const [error, setError] = useState<Message | "">("");
  const [busy, setBusy] = useState(false);
  const { t } = useLocalization();

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const { error } = await client.auth.signInWithPassword({
        email: String(fields.get("email")).trim(),
        password: String(fields.get("password")),
      });
      if (error) setError(error.code === "invalid_credentials" ? "invalidCredentials" : "signInError");
    } catch {
      setError("signInConnectionError");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="welcome-card">
      <p className="brand">{t("brand")}</p>
      <h1>{t("signInTitle")}</h1>
      <form className="form-stack" onSubmit={signIn}>
        <label>{t("email")}<input name="email" type="email" autoComplete="username" required /></label>
        <label>{t("password")}<input name="password" type="password" autoComplete="current-password" required /></label>
        {error && <p className="error" role="alert">{t(error)}</p>}
        <button className="primary" disabled={busy}>{t(busy ? "signingIn" : "signIn")}</button>
      </form>
    </main>
  );
}
