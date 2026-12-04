import type { CSSProperties } from "react";

const coverColors = [
  "#874b43", "#ac6548", "#9e6148", "#ad8642", "#796246", "#a45160", "#834961",
  "#715775", "#635a89", "#474e76", "#47667f", "#537988", "#467477", "#53756b",
  "#476552", "#647143", "#78804c", "#706b57", "#796357", "#615265", "#4a5158",
] as const;

export function bookCoverColor(bookId: string) {
  // Use the last eight hex digits of the book's UUID for a stable palette index.
  return coverColors[Number.parseInt(bookId.slice(-8), 16) % coverColors.length];
}

export function bookCoverStyle(bookId: string) {
  const background = bookCoverColor(bookId);
  const [red, green, blue] = [1, 3, 5].map((offset) => {
    const channel = Number.parseInt(background.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  // Choose the higher-contrast foreground for this palette color.
  return { "--book-color": background, "--book-ink": luminance > 0.179 ? "#000" : "#fff" } as CSSProperties;
}
