"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { getLocale, languages } from "../localization/messages";
import type { Locale } from "../localization/messages";
import { useLocalization } from "../localization/use-localization";
import { Modal } from "./modal";
import { useReadingClient } from "./reading-client";

export const defaultFontSize = { value: "large", percent: 100 } as const;

const fontSizes = [
  { value: "small", percent: 75 },
  { value: "normal", percent: 90 },
  defaultFontSize,
] as const;

type FontSize = (typeof fontSizes)[number]["value"];
export type SettingsDialog = "localization" | "fontSize" | "settings";

export function getFontSize(value: unknown) {
  return fontSizes.find((size) => size.value === value);
}

const saveErrors = {
  localization: "saveLanguageError",
  fontSize: "saveFontSizeError",
  settings: "saveSettingsError",
} as const;

export function ReadingSettings({ dialog, size, onClose }: {
  dialog: SettingsDialog;
  size: FontSize;
  onClose: () => void;
}) {
  const client = useReadingClient();
  const { locale, t } = useLocalization();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const showLocalization = dialog !== "fontSize";
  const showFontSize = dialog !== "localization";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const selectedLocale = getLocale(fields.get("locale"));
    const selectedSize = getFontSize(fields.get("font-size"));
    if ((showLocalization && !selectedLocale) || (showFontSize && !selectedSize)) return;

    const data: { locale?: Locale; font_size?: FontSize } = {};
    if (selectedLocale) data.locale = selectedLocale;
    if (selectedSize) data.font_size = selectedSize.value;

    setBusy(true);
    setFailed(false);
    try {
      const { error } = await client.auth.updateUser({ data });
      if (error) throw error;
      onClose();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal onClose={onClose} busy={busy} labelledBy="settings-heading">
      <header className="dialog-heading">
        <h2 id="settings-heading">{t(dialog)}</h2>
      </header>
      <form className="form-stack" onSubmit={save}>
        {showLocalization && (
          <fieldset className="settings-options" disabled={busy}>
            <legend className={dialog === "localization" ? "visually-hidden" : undefined}>{t("localization")}</legend>
            {languages.map(({ value, label }) => (
              <label key={value} lang={value}>
                <input type="radio" name="locale" value={value} defaultChecked={locale === value} />
                <span>{label}</span>
              </label>
            ))}
          </fieldset>
        )}
        {showFontSize && (
          <fieldset className="settings-options" disabled={busy}>
            <legend className={dialog === "fontSize" ? "visually-hidden" : undefined}>{t("fontSize")}</legend>
            {fontSizes.map(({ value }) => (
              <label key={value}>
                <input type="radio" name="font-size" value={value} defaultChecked={size === value} />
                <span>{t(value)}</span>
              </label>
            ))}
          </fieldset>
        )}
        {failed && <p className="error" role="alert">{t(saveErrors[dialog])}</p>}
        <div className="editor-actions">
          <button className="primary" disabled={busy}>{t(busy ? "saving" : "save")}</button>
          <button type="button" className="quiet" disabled={busy} onClick={onClose}>
            {t(dialog === "settings" ? "cancel" : "maybeLater")}
          </button>
        </div>
      </form>
    </Modal>
  );
}
