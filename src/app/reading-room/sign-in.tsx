"use client";

import type { SupabaseClient } from "@supabase/supabase-js";
import { useState } from "react";
import type { FormEvent } from "react";

export function SignIn({ client }: { client: SupabaseClient }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
      if (error) setError(error.message);
    } catch {
      setError("Could not reach Supabase. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="welcome-card">
      <p className="brand">Between the Pages</p>
      <h1>Sign in to your shelf</h1>
      <form className="form-stack" onSubmit={signIn}>
        <label>Email<input name="email" type="email" autoComplete="username" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </main>
  );
}
