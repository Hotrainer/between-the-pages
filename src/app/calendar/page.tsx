import { localizedPageMetadata } from "../localization/server";
import ReadingCalendar from "./reading-calendar";

export function generateMetadata() {
  return localizedPageMetadata("readingCalendar");
}

export default function CalendarPage() {
  return <ReadingCalendar />;
}
