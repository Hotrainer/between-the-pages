import { localizedPageMetadata } from "../localization/server";
import { MyRating } from "./my-rating";

export function generateMetadata() {
  return localizedPageMetadata("myRating");
}

export default function RatingPage() {
  return <MyRating />;
}
