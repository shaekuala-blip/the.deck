// "What day is it?" -- always answered in Central time (Texas), no matter
// where the student's phone or laptop thinks it is, so a new day always
// starts at midnight Central for everyone.

const TIME_ZONE = "America/Chicago";

// The "en-CA" locale happens to print dates as YYYY-MM-DD.
const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

// e.g. "2026-12-23"
export function centralDateString(date = new Date()) {
  return dateFormatter.format(date);
}

// A whole number that goes up by exactly 1 at each Central midnight. Used to
// pick "the card of the day" so everyone gets the same card on the same day.
export function centralDayNumber(date = new Date()) {
  const [y, m, d] = centralDateString(date).split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}
