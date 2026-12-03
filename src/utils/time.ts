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
  return new Intl.DateTimeFormat('ar-EG', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(d);
}
