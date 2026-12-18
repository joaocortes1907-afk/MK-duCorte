export const SHOP_TIMEZONE = "America/Araguaina";
export const SHOP_UTC_OFFSET_HOURS = -3; // America/Araguaina is fixed UTC-3 (no DST)

/**
 * Parses "YYYY-MM-DD" and "HH:mm" in America/Araguaina (UTC-3) into a UTC Date.
 */
export function parseShopDateTime(dateStr: string, timeStr: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hour, minute] = timeStr.split(":").map(Number);
  // UTC-3 means UTC = local + 3 hours
  return new Date(Date.UTC(year, month - 1, day, hour - SHOP_UTC_OFFSET_HOURS, minute, 0, 0));
}

/**
 * Returns "YYYY-MM-DD" in America/Araguaina for a given Date.
 */
export function toShopDateString(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: SHOP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

/**
 * Returns "HH:mm" in America/Araguaina for a given Date.
 */
export function toShopTimeString(date: Date): string {
  const parts = new Intl.DateTimeFormat("pt-BR", {
    timeZone: SHOP_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const h = parts.find((p) => p.type === "hour")?.value ?? "00";
  const m = parts.find((p) => p.type === "minute")?.value ?? "00";
  return `${h === "24" ? "00" : h}:${m}`;
}

/**
 * Returns day of week (0=Sunday .. 6=Saturday) for a "YYYY-MM-DD" string.
 */
export function getDayOfWeek(dateStr: string): number {
  const d = parseShopDateTime(dateStr, "12:00");
  // Use UTC day because 12:00 UTC-3 is 15:00 UTC on the exact same calendar day
  return d.getUTCDay();
}

/**
 * Adds N days to a "YYYY-MM-DD" string and returns a new "YYYY-MM-DD".
 */
export function addDaysToDateString(dateStr: string, days: number): string {
  const d = parseShopDateTime(dateStr, "12:00");
  d.setUTCDate(d.getUTCDate() + days);
  return toShopDateString(d);
}

/**
 * Returns UTC start and end bounds covering an entire calendar day in America/Araguaina.
 */
export function getShopDayBounds(dateStr: string): { start: Date; end: Date } {
  const start = parseShopDateTime(dateStr, "00:00");
  const nextDay = addDaysToDateString(dateStr, 1);
  const end = parseShopDateTime(nextDay, "00:00");
  return { start, end };
}

/**
 * Returns UTC start and end bounds for a Monday-to-Sunday week containing dateStr in America/Araguaina.
 */
export function getShopWeekBounds(dateStr: string): {
  start: Date;
  end: Date;
  startDateStr: string;
  endDateStr: string;
} {
  const dow = getDayOfWeek(dateStr);
  // Monday = 1 .. Saturday = 6, Sunday = 0 -> offset to Monday
  const diffToMonday = dow === 0 ? -6 : 1 - dow;
  const startDateStr = addDaysToDateString(dateStr, diffToMonday);
  const endDateStr = addDaysToDateString(startDateStr, 6);
  const nextMondayStr = addDaysToDateString(startDateStr, 7);
  return {
    start: parseShopDateTime(startDateStr, "00:00"),
    end: parseShopDateTime(nextMondayStr, "00:00"),
    startDateStr,
    endDateStr,
  };
}

/**
 * Returns UTC start and end bounds for the month containing dateStr in America/Araguaina.
 */
export function getShopMonthBounds(dateStr: string): {
  start: Date;
  end: Date;
  year: number;
  month: number;
  daysInMonth: number;
} {
  const [year, month] = dateStr.split("-").map(Number);
  const firstDay = `${year}-${String(month).padStart(2, "0")}-01`;
  const nextMonthYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextFirstDay = `${nextMonthYear}-${String(nextMonth).padStart(2, "0")}-01`;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    start: parseShopDateTime(firstDay, "00:00"),
    end: parseShopDateTime(nextFirstDay, "00:00"),
    year,
    month,
    daysInMonth,
  };
}

/**
 * Returns UTC start and end bounds for the year containing dateStr in America/Araguaina.
 */
export function getShopYearBounds(dateStr: string): {
  start: Date;
  end: Date;
  year: number;
} {
  const [year] = dateStr.split("-").map(Number);
  return {
    start: parseShopDateTime(`${year}-01-01`, "00:00"),
    end: parseShopDateTime(`${year + 1}-01-01`, "00:00"),
    year,
  };
}

/**
 * Converts "HH:mm" into minutes since 00:00.
 */
export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

/**
 * Converts minutes since 00:00 into "HH:mm".
 */
export function minutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}
