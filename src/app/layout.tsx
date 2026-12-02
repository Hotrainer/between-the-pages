import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import ReadingRoom from "./reading-room";

export const metadata: Metadata = {
  title: "Between the Pages",
  description: "A personal reading tracker.",
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#edf3fb" },
    { media: "(prefers-color-scheme: dark)", color: "#161021" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  return (
    <html lang="en">
      <body>
        {url && key ? (
          <ReadingRoom url={url} publishableKey={key}>{children}</ReadingRoom>
        ) : (
          <main className="welcome-card">
            <p className="brand">Between the Pages</p>
            <h1>Set up your reading room</h1>
            <p>Connect a Supabase project to start using the tracker. See the setup instructions in README.md.</p>
          </main>
        )}
      </body>
    </html>
  );
}
