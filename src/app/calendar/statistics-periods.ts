export const statisticLabels = [
  ["today", "Today"],
  ["this_week", "This week"],
  ["this_month", "This month"],
  ["year_to_date", "Year to date"],
] as const;

export type StatisticsPeriod = (typeof statisticLabels)[number][0];
