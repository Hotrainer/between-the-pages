"use client";

import { createClient } from "@supabase/supabase-js";
import type { User } from "@supabase/supabase-js";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { getLocale, getLocalization, localeCookie } from "./localization/messages";
import type { Locale } from "./localization/messages";
import { Localization, useLocalization } from "./localization/use-localization";
import { ReadingAccess } from "./reading-room/reading-access";
import { ReadingClient } from "./reading-room/reading-client";
import { defaultFontSize, getFontSize, ReadingSettings } from "./reading-room/reading-settings";
import type { SettingsDialog } from "./reading-room/reading-settings";
import { RoomHeader } from "./reading-room/room-header";
import { SignIn } from "./reading-room/sign-in";

export { useReadingClient } from "./reading-room/reading-client";
export { ReadingShelf } from "./reading-room/reading-shelf";

export default function ReadingRoom({ url, publishableKey, initialLocale, children }: {
  url: string;
  publishableKey: string;
  initialLocale: Locale;
  children: ReactNode;
}) {
  const [client] = useState(() => createClient(url, publishableKey));
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [browserLocale, setBrowserLocale] = useState(initialLocale);
  const pathname = usePathname();
  const localization = useMemo(() => getLocalization(browserLocale), [browserLocale]);

  useEffect(() => {
    const { data: { subscription } } = client.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user ?? null;
      const savedLocale = getLocale(nextUser?.user_metadata?.locale);
      if (savedLocale) setBrowserLocale(savedLocale);
      setUser(nextUser);
    });
    return () => subscription.unsubscribe();
  }, [client]);

  useEffect(() => {
    document.documentElement.lang = browserLocale;
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${localeCookie}=${browserLocale}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  }, [browserLocale]);

  useEffect(() => {
    const { t } = localization;
    const pageTitle = pathname === "/calendar" ? t("readingCalendar")
      : pathname === "/rating" ? t("myRating")
      : undefined;
    document.title = pageTitle ? `${pageTitle} · ${t("brand")}` : t("brand");
  }, [localization, pathname]);

  return (
    <Localization.Provider value={localization}>
      {user === undefined ? (
        <main className="welcome-card" role="status">{localization.t("openingRoom")}</main>
      ) : user ? (
        <ReadingClient.Provider key={user.id} value={client}>
          <ReadingAccess>
            {(isAdmin) => <SignedInRoom user={user} isAdmin={isAdmin}>{children}</SignedInRoom>}
          </ReadingAccess>
        </ReadingClient.Provider>
      ) : <SignIn client={client} />}
    </Localization.Provider>
  );
}

function SignedInRoom({ user, isAdmin, children }: { user: User; isAdmin: boolean; children: ReactNode }) {
  const savedFontSize = getFontSize(user.user_metadata?.font_size);
  const fontSize = savedFontSize ?? defaultFontSize;
  const savedLocale = getLocale(user.user_metadata?.locale);
  const [dismissedLanguage, setDismissedLanguage] = useState(false);
  const [dismissedFontSize, setDismissedFontSize] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const dialog: SettingsDialog | null = settingsOpen ? "settings"
    : !savedLocale && !dismissedLanguage ? "localization"
    : !savedFontSize && !dismissedFontSize ? "fontSize"
    : null;
  const { locale } = useLocalization();

  function closeSettings() {
    if (dialog === "localization") setDismissedLanguage(true);
    if (dialog === "fontSize") setDismissedFontSize(true);
    if (dialog === "settings") setSettingsOpen(false);
  }

  return (
    <div className="reading-room" lang={locale} style={{ "--font-scale": fontSize.percent / 100 } as CSSProperties}>
      <RoomHeader isAdmin={isAdmin} onOpenSettings={() => setSettingsOpen(true)} />
      {children}
      {dialog && <ReadingSettings key={dialog} dialog={dialog} size={fontSize.value} onClose={closeSettings} />}
    </div>
  );
}
