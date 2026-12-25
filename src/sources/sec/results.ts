const DAY = 24 * 60 * 60 * 1000;
const SAME_WEEKDAY_NEXT_YEAR = 364;
const EARLY_FIGURES = 30;   // figures published this many days before a report belong to it
const SHORTEST_QUARTER = 45;
const LONGEST_QUARTER = 140; // the fourth quarter takes longer, because the annual report is audited

const addDays = (date: string, days: number) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);

/**
 * When the next report is expected: companies keep to nearly the same week each year. Null when a year of reports is
 * not known, and when the expected day has passed without a report.
 */
export function estimateNextReport(results: string[], today: string): string | null {
  const reports = results.filter((date, i) => i === 0 || results[i - 1] > addDays(date, EARLY_FIGURES));
  if (reports.length === 0) return null;
  const earliest = addDays(reports[0], SHORTEST_QUARTER);
  const next = reports.map((date) => addDays(date, SAME_WEEKDAY_NEXT_YEAR)).filter((date) => date > earliest).at(-1);
  return next && next >= today && next <= addDays(reports[0], LONGEST_QUARTER) ? next : null;
}
