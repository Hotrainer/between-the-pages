export const statuses = { want: "Want to read", reading: "Reading", finished: "Finished" } as const;
export const maxBookRating = 10;
export const finishedDateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

export type Status = keyof typeof statuses;
export type BookFields = {
  title: string;
  author: string;
  language: string;
  total_pages: number;
  current_page: number;
  status: Status;
  rating: number | null;
  tags: string[];
};
export type Book = BookFields & { id: string; finished_on: string | null };
export type Note = { id: string; body: string; created_at: string };
export const bookColumns = "id,title,author,language,total_pages,current_page,status,rating,tags,finished_on";
