import type { EventDate, Locale } from "@shared/family/types";

const MONTHS: Record<Locale, string[]> = {
  en: [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ],
  he: [
    "ינואר",
    "פברואר",
    "מרץ",
    "אפריל",
    "מאי",
    "יוני",
    "יולי",
    "אוגוסט",
    "ספטמבר",
    "אוקטובר",
    "נובמבר",
    "דצמבר",
  ],
};

const ABOUT: Record<Locale, string> = { en: "c.", he: "בערך" };

/**
 * "1934", "Jul 1934" or "15 Jul 1934" from "YYYY[-MM[-DD]]"; null if
 * unreadable. Without the year: "", "Jul" or "15 Jul".
 */
function formatPoint(
  iso: string,
  locale: Locale,
  withYear = true,
): string | null {
  const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/.exec(iso);
  if (!m) return null;
  const [, y, mo, d] = m;
  const month = mo ? MONTHS[locale][Number(mo) - 1] : undefined;
  if (!month) return withYear ? y! : "";
  const day = d ? `${Number(d)} ` : "";
  const dayMonth = locale === "he" && d ? `${day}ב${month}` : `${day}${month}`;
  return withYear ? `${dayMonth} ${y}` : dayMonth;
}

/**
 * A date as the timeline shows it: "15 Jul 1934", "c. 1851", "1936–1949".
 * Null when there is nothing to show.
 */
export function formatEventDate(
  date: EventDate | null,
  locale: Locale,
): string | null {
  if (!date || !date.start) return null;
  const start = formatPoint(date.start, locale);
  if (!start) return date.text || null;
  let out = start;
  if (date.end && date.end !== date.start) {
    const end = formatPoint(date.end, locale);
    if (end) out = `${start}–${end}`;
  }
  return date.approximate ? `${ABOUT[locale]} ${out}` : out;
}

/**
 * The date under an event's title, which already gives the year: the day
 * and month without it ("15 Jul", "May", "Jul–Mar"). Null when there is
 * nothing more than the year to say.
 */
export function dateBelowTitle(
  date: EventDate | null,
  locale: Locale,
): string | null {
  if (!date?.start) return null;
  const start = formatPoint(date.start, locale, false);
  if (start === null) return null;
  const end =
    date.end && date.end !== date.start
      ? formatPoint(date.end, locale, false)
      : "";
  return start && end ? `${start}–${end}` : start || null;
}

/** The years for an event's title, with "c." when the date is approximate. */
export function titleYear(date: EventDate | null, locale: Locale): string {
  const years = yearLabel(date);
  return years && date?.approximate ? `${ABOUT[locale]} ${years}` : years;
}

/** The first year of a date, or null. */
export function startYear(date: EventDate | null): number | null {
  const y = date?.start ? Number(date.start.slice(0, 4)) : NaN;
  return Number.isFinite(y) ? y : null;
}

/** The last year of a date (the start year unless it is a range), or null. */
export function endYear(date: EventDate | null): number | null {
  const y = date?.end ? Number(date.end.slice(0, 4)) : NaN;
  return Number.isFinite(y) ? y : startYear(date);
}

/** The years of a date for a title: "1921", or "1939–1945" for a span. */
export function yearLabel(date: EventDate | null): string {
  const from = startYear(date);
  if (from === null) return "";
  const to = endYear(date);
  return to !== null && to !== from ? `${from}–${to}` : String(from);
}

/**
 * Whole years from one "YYYY[-MM[-DD]]" date to another. `exact` is false
 * when a missing month or day leaves it one year either way.
 */
export function ageBetween(
  from: string | null,
  to: string | null,
): { years: number; exact: boolean } | null {
  if (!from || !to) return null;
  const [by, bm, bd] = from.split("-").map(Number);
  const [dy, dm, dd] = to.split("-").map(Number);
  if (!by || !dy) return null;
  let years = dy - by;
  let exact = false;
  if (bm && dm) {
    if (dm !== bm) {
      if (dm < bm) years -= 1;
      exact = true;
    } else if (bd && dd) {
      if (dd < bd) years -= 1;
      exact = true;
    }
  }
  return years < 0 ? null : { years, exact };
}
