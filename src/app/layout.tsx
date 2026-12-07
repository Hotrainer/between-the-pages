import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";
import "./globals.css";
import ReadingRoom from "./reading-room";
import { translate } from "./localization/messages";
import { getBrowserLocale } from "./localization/server";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getBrowserLocale();
  const brand = translate(locale, "brand");
  return {
    title: { default: brand, template: `%s · ${brand}` },
    description: translate(locale, "description"),
  };
}

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#edf3fb" },
    { media: "(prefers-color-scheme: dark)", color: "#161021" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Render the document with the nonce generated for this request.
  await connection();
  const locale = await getBrowserLocale();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  return (
    <html lang={locale}>
      <body>
        {url && key ? (
          <ReadingRoom url={url} publishableKey={key} initialLocale={locale}>{children}</ReadingRoom>
        ) : (
          <main className="welcome-card">
            <p className="brand">{translate(locale, "brand")}</p>
            <h1>{translate(locale, "setupTitle")}</h1>
            <p>{translate(locale, "setupDescription")}</p>
          </main>
        )}
      </body>
    </html>
  );
}
