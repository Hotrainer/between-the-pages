export const statisticsPeriods = ["today", "this_week", "this_month", "year_to_date"] as const;

export type StatisticsPeriod = (typeof statisticsPeriods)[number];
