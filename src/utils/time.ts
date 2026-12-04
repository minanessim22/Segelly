export type Period12 = 'AM' | 'PM';

export interface Time12Value {
  hour: number; // 1..12
  minute: number; // 0..59
  period: Period12;
}

export function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return getLocalDateString(date);
}

export function dateToTime12(input: Date | number): Time12Value {
  const d = typeof input === 'number' ? new Date(input) : input;
  const h24 = d.getHours();
  const minute = d.getMinutes();
  const period: Period12 = h24 >= 12 ? 'PM' : 'AM';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hour: hour12, minute, period };
}

export function formatTime12Arabic(t: Time12Value): string {
  const suffix = t.period === 'AM' ? 'ص' : 'م';
  return `${pad2(t.hour)}:${pad2(t.minute)} ${suffix}`;
}

export function formatTimestamp12Arabic(ts: number): string {
  return formatTime12Arabic(dateToTime12(ts));
}

export function formatDateTimeArabic(ts: number): string {
  return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(ts));
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
}

export function getMonthRange(monthKey: string): { from: string; to: string } {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  const now = new Date();
  const year = match ? Number(match[1]) : now.getFullYear();
  const month = match ? Number(match[2]) : now.getMonth() + 1;
  const safeYear = Number.isFinite(year) && year >= 2000 ? year : now.getFullYear();
  const safeMonth = Number.isFinite(month) && month >= 1 && month <= 12 ? month : now.getMonth() + 1;
  const lastDay = new Date(safeYear, safeMonth, 0).getDate();
  const prefix = `${safeYear}-${pad2(safeMonth)}`;
  return { from: `${prefix}-01`, to: `${prefix}-${pad2(lastDay)}` };
}

export function formatArabicMonthYear(monthKey: string): string {
  const { from } = getMonthRange(monthKey);
  const [year, month] = from.split('-').map(Number);
  return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, month - 1, 1));
}

/**
 * Parses a stored 12-hour Arabic time such as "04:30 م" back into the picker value.
 */
export function parseTime12Arabic(value: string | null | undefined): Time12Value | null {
  if (!value) return null;
  const match = value.trim().match(/^(\d{1,2}):(\d{2})\s*(ص|م)$/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isFinite(hour) || hour < 1 || hour > 12) return null;
  if (!Number.isFinite(minute) || minute < 0 || minute > 59) return null;
  return { hour, minute, period: match[3] === 'ص' ? 'AM' : 'PM' };
}

export function toMinutesFromMidnight(t: Time12Value): number {
  const safeHour = ((t.hour - 1 + 12) % 12) + 1;
  const h24 =
    t.period === 'AM'
      ? safeHour === 12
        ? 0
        : safeHour
      : safeHour === 12
        ? 12
        : safeHour + 12;
  return h24 * 60 + Math.max(0, Math.min(59, t.minute));
}

/**
 * Calculates net duration in hours between two 12-hour times.
 * Automatically handles overnight shifts crossing midnight (e.g. 08:00 م -> 02:30 ص = 6.5 hours).
 */
export function calculateRangeDurationHours(start: Time12Value, end: Time12Value): number {
  const startMin = toMinutesFromMidnight(start);
  const endMin = toMinutesFromMidnight(end);
  if (endMin === startMin) {
    return 0;
  }
  const diffMinutes = endMin > startMin ? endMin - startMin : 24 * 60 - startMin + endMin;
  return Math.round((diffMinutes / 60) * 100) / 100;
}

export function calculateElapsedDurationHours(startTs: number, endTs: number): number {
  const diffMs = Math.max(0, endTs - startTs);
  return Math.round((diffMs / 3_600_000) * 100) / 100;
}

export function formatDurationHMS(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

export function formatHoursArabic(hours: number): string {
  const rounded = Math.round(hours * 100) / 100;
  const wholeHours = Math.floor(rounded);
  const mins = Math.round((rounded - wholeHours) * 60);
  if (mins === 0) {
    return `${rounded} ساعة`;
  }
  if (wholeHours === 0) {
    return `${rounded} ساعة (${mins} دقيقة)`;
  }
  return `${rounded} ساعة (${wholeHours} س ${mins} د)`;
}

export function formatArabicDate(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(d);
}
