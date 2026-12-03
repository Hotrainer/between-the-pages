"use client";

import { createClient } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { ReadingClient } from "./reading-room/reading-client";
import { RoomHeader } from "./reading-room/room-header";
import { SignIn } from "./reading-room/sign-in";

export { useReadingClient } from "./reading-room/reading-client";
export { ReadingShelf } from "./reading-room/reading-shelf";

export default function ReadingRoom({ url, publishableKey, children }: {
  url: string;
  publishableKey: string;
  children: ReactNode;
}) {
  const [client] = useState(() => createClient(url, publishableKey));
  const [userId, setUserId] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user.id ?? null);
    });
    return () => subscription.unsubscribe();
  }, [client]);

  if (userId === undefined) return <main className="welcome-card" role="status">Opening your reading room…</main>;
  if (!userId) return <SignIn client={client} />;
  return (
    <ReadingClient.Provider key={userId} value={client}>
      <RoomHeader />
      {children}
    </ReadingClient.Provider>
  );
}
