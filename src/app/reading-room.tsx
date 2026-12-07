"use client";

import { createClient } from "@supabase/supabase-js";
import type { User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { defaultFontSize, FontSizeDialog, getFontSize } from "./reading-room/font-size";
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
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, [client]);

  if (user === undefined) return <main className="welcome-card" role="status">Opening your reading room…</main>;
  if (!user) return <SignIn client={client} />;
  return (
    <ReadingClient.Provider key={user.id} value={client}>
      <SignedInRoom user={user}>{children}</SignedInRoom>
    </ReadingClient.Provider>
  );
}

function SignedInRoom({ user, children }: { user: User; children: ReactNode }) {
  const savedFontSize = getFontSize(user.user_metadata?.font_size);
  const fontSize = savedFontSize ?? defaultFontSize;
  const [fontSettingsOpen, setFontSettingsOpen] = useState(!savedFontSize);

  return (
    <div className="reading-room" style={{ "--font-scale": fontSize.percent / 100 } as CSSProperties}>
      <RoomHeader onOpenFontSettings={() => setFontSettingsOpen(true)} />
      {children}
      {fontSettingsOpen && (
        <FontSizeDialog
          size={fontSize.value}
          firstTime={!savedFontSize}
          onClose={() => setFontSettingsOpen(false)}
        />
      )}
    </div>
  );
}
