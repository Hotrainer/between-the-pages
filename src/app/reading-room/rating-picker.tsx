"use client";

import { useRef, useState } from "react";
import type { PointerEvent } from "react";
import { useLocalization } from "../localization/use-localization";
import { maxBookRating } from "./book";

const ratings = Array.from({ length: maxBookRating }, (_, index) => index + 1);

function ratingAtPointer(event: PointerEvent<HTMLDivElement>) {
  const { left, width } = event.currentTarget.getBoundingClientRect();
  const index = Math.floor((event.clientX - left) / width * maxBookRating);
  return Math.max(1, Math.min(maxBookRating, index + 1));
}

export function RatingPicker({ initialRating, disabled }: { initialRating: number | null; disabled: boolean }) {
  const { t } = useLocalization();
  const [rating, setRating] = useState(initialRating);
  const [preview, setPreview] = useState<number | null>(null);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const shownRating = preview ?? rating;

  function startPicking(event: PointerEvent<HTMLDivElement>) {
    if (disabled || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setPreview(ratingAtPointer(event));
  }

  function previewRating(event: PointerEvent<HTMLDivElement>) {
    if (disabled || !event.isPrimary) return;
    if (event.pointerType === "mouse" || event.currentTarget.hasPointerCapture(event.pointerId)) {
      setPreview(ratingAtPointer(event));
    }
  }

  function finishPicking(event: PointerEvent<HTMLDivElement>) {
    if (disabled || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const nextRating = ratingAtPointer(event);
    inputs.current[nextRating]?.focus({ preventScroll: true });
    setRating(nextRating);
    setPreview(null);
  }

  function clearRating() {
    inputs.current[1]?.focus({ preventScroll: true });
    setRating(null);
    setPreview(null);
  }

  return (
    <fieldset className="rating-picker" disabled={disabled}>
      <legend>{t("rating")}</legend>
      <div className="rating-row">
        <div
          className="rating-stars"
          onPointerDown={startPicking}
          onPointerMove={previewRating}
          onPointerUp={finishPicking}
          onPointerLeave={() => setPreview(null)}
          onLostPointerCapture={() => setPreview(null)}
        >
          {ratings.map((value) => (
            <label key={value}>
              <input
                ref={(input) => { inputs.current[value] = input; }}
                className="visually-hidden"
                type="radio"
                name="rating"
                value={value}
                aria-label={t("scoreOutOf", { value, max: maxBookRating })}
                checked={rating === value}
                onChange={() => { setRating(value); setPreview(null); }}
              />
              <span aria-hidden="true">{value <= (shownRating ?? 0) ? "★" : "☆"}</span>
            </label>
          ))}
        </div>
        <span className="rating-score" aria-hidden="true">{shownRating ?? "—"} / {maxBookRating}</span>
      </div>
      <button className="quiet rating-clear" type="button" onClick={clearRating} disabled={rating === null}>{t("clearRating")}</button>
    </fieldset>
  );
}
