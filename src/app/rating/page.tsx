import type { Metadata } from "next";
import { MyRating } from "./my-rating";

export const metadata: Metadata = { title: "My Rating · Between the Pages" };

export default function RatingPage() {
  return <MyRating />;
}
