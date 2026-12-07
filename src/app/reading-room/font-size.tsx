"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Modal } from "./modal";
import { useReadingClient } from "./reading-client";

export const defaultFontSize = { value: "large", label: "Large", percent: 100 } as const;

const fontSizes = [
  { value: "small", label: "Small", percent: 75 },
  { value: "normal", label: "Normal", percent: 90 },
  defaultFontSize,
] as const;

type FontSize = (typeof fontSizes)[number]["value"];

export function getFontSize(value: unknown) {
  return fontSizes.find((size) => size.value === value);
}

export function FontSizeDialog({ size, firstTime, onClose }: {
  size: FontSize;
  firstTime: boolean;
  onClose: () => void;
}) {
  const client = useReadingClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selected = getFontSize(new FormData(event.currentTarget).get("font-size"));
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      const { error } = await client.auth.updateUser({ data: { font_size: selected.value } });
      if (error) throw error;
      onClose();
    } catch {
      setError("Could not save your font size. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose} busy={busy} labelledBy="font-size-heading">
      <header className="dialog-heading">
        <h2 id="font-size-heading">Font size</h2>
      </header>
      <form className="form-stack" onSubmit={save}>
        <fieldset className="font-size-options" disabled={busy}>
          <legend className="visually-hidden">Available font sizes</legend>
          {fontSizes.map(({ value, label, percent }) => (
            <label key={value}>
              <input type="radio" name="font-size" value={value} defaultChecked={size === value} />
              <span>{label}</span>
              <span>{percent}%</span>
            </label>
          ))}
        </fieldset>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="editor-actions">
          <button className="primary" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
          <button type="button" className="quiet" disabled={busy} onClick={onClose}>
            {firstTime ? "Maybe later" : "Cancel"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
