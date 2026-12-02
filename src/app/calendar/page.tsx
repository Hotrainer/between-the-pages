import type { Metadata } from "next";
import ReadingCalendar from "./reading-calendar";

export const metadata: Metadata = { title: "Reading Calendar · Between the Pages" };

export default function CalendarPage() {
  return <ReadingCalendar />;
}
