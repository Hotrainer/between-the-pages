export const monthFormat = new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" });
export const dayFormat = new Intl.DateTimeFormat("en", { dateStyle: "full", timeZone: "UTC" });
export const percentFormat = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1 });
