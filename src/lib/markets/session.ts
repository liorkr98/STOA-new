/**
 * Whether the US stock market (NYSE and Nasdaq regular session) is open, and
 * how long until it closes or opens. Regular hours are 9:30 to 16:00 New York
 * time on weekdays, minus the exchange holidays below, with a 13:00 close on
 * the listed early-close days. The calendar is published by NYSE a few years
 * ahead; extend these lists each year. Days outside them fall back to plain
 * weekday hours.
 */

const HOLIDAYS = new Set([
  "2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25",
  "2026-06-19", "2026-07-03", "2026-09-07", "2026-11-26", "2026-12-25",
  "2027-01-01", "2027-01-18", "2027-02-15", "2027-03-26", "2027-05-31",
  "2027-06-18", "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24",
]);

const EARLY_CLOSE = new Set(["2026-11-27", "2026-12-24", "2027-11-26"]);

const OPEN_MIN = 9 * 60 + 30;
const CLOSE_MIN = 16 * 60;
const EARLY_CLOSE_MIN = 13 * 60;

export interface MarketSession {
  open: boolean;
  /** Minutes until the next close (when open) or the next open (when closed). */
  minutesUntil: number;
}

interface NyClock {
  date: string;
  weekday: number;
  minutes: number;
}

function nyClock(at: Date): NyClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    weekday,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

function isTradingDay(date: string, weekday: number): boolean {
  return weekday >= 1 && weekday <= 5 && !HOLIDAYS.has(date);
}

function closeMinute(date: string): number {
  return EARLY_CLOSE.has(date) ? EARLY_CLOSE_MIN : CLOSE_MIN;
}

export function marketSession(at: Date): MarketSession {
  const now = nyClock(at);
  if (isTradingDay(now.date, now.weekday)) {
    const close = closeMinute(now.date);
    if (now.minutes >= OPEN_MIN && now.minutes < close) {
      return { open: true, minutesUntil: close - now.minutes };
    }
    if (now.minutes < OPEN_MIN) {
      return { open: false, minutesUntil: OPEN_MIN - now.minutes };
    }
  }
  // Walk forward a day at a time (noon New York, clear of DST edges) to the next trading day.
  let minutes = 24 * 60 - now.minutes;
  for (let day = 1; day <= 10; day++) {
    const probe = nyClock(new Date(at.getTime() + day * 24 * 60 * 60 * 1000));
    if (isTradingDay(probe.date, probe.weekday)) {
      return { open: false, minutesUntil: minutes + OPEN_MIN };
    }
    minutes += 24 * 60;
  }
  return { open: false, minutesUntil: minutes };
}

/** "2h 14m", "45m", or "3 days" past 48 hours. */
export function untilLabel(minutes: number): string {
  if (minutes >= 48 * 60) return `${Math.round(minutes / (24 * 60))} days`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** The status line beside the Markets date. */
export function sessionLabel(session: MarketSession, at: Date): string {
  if (session.open) return `US market open · closes in ${untilLabel(session.minutesUntil)}`;
  if (session.minutesUntil <= 6 * 60) return `US market closed · opens in ${untilLabel(session.minutesUntil)}`;
  const opensAt = new Date(at.getTime() + session.minutesUntil * 60 * 1000);
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-US", { weekday: "long", timeZone: "America/New_York" });
  const day = fmt(opensAt) === fmt(at) ? "today" : fmt(opensAt);
  return `US market closed · opens ${day}, 9:30 New York time`;
}
