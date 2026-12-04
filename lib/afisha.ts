type DatedPerformance = { dateIso: string; time: string };

export type AfishaSelection<T> = {
  upcoming: T[];
  past: T[];
  /** 'recent' — past performances within the last RECENT_PAST_DAYS; 'season' — older ones shown only when nothing else exists. */
  pastKind: 'recent' | 'season';
};

export const AFISHA_MINIMUM_ROWS = 8;
export const RECENT_PAST_DAYS = 180;
export const LAST_SEASON_ROWS = 4;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function israelDateTime(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}T${value('hour')}:${value('minute')}`;
}

function startKey(row: DatedPerformance): string {
  const match = row.time.trim().match(/^(\d{1,2}):(\d{2})/);
  // A date without a known time remains upcoming throughout that day.
  const time = match ? `${match[1].padStart(2, '0')}:${match[2]}` : '23:59';
  return `${row.dateIso}T${time}`;
}

function shiftIsoDate(dateIso: string, days: number): string {
  const [year, month, day] = dateIso.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export function isPastPerformance(row: DatedPerformance, now = new Date()): boolean {
  return ISO_DATE.test(row.dateIso) && startKey(row) < israelDateTime(now);
}

/**
 * All upcoming performances; if there are fewer than eight, fill up with past performances
 * from the last half year. If there is nothing upcoming and nothing recent, show the last
 * season (a few most recent past performances, however old) so a seasonal show's page is not empty.
 */
export function selectAfisha<T extends DatedPerformance>(rows: readonly T[], now = new Date()): AfishaSelection<T> {
  const current = israelDateTime(now);
  const recentFrom = shiftIsoDate(current.slice(0, 10), -RECENT_PAST_DAYS);
  const valid = rows.filter((row) => ISO_DATE.test(row.dateIso));
  const upcoming = valid.filter((row) => startKey(row) >= current).sort((a, b) => startKey(a).localeCompare(startKey(b)));
  const past = valid.filter((row) => startKey(row) < current).sort((a, b) => startKey(b).localeCompare(startKey(a)));
  const recent = past.filter((row) => row.dateIso >= recentFrom);

  if (upcoming.length === 0 && recent.length === 0) {
    return { upcoming, past: past.slice(0, LAST_SEASON_ROWS), pastKind: 'season' };
  }
  return { upcoming, past: recent.slice(0, Math.max(0, AFISHA_MINIMUM_ROWS - upcoming.length)), pastKind: 'recent' };
}
