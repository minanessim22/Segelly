import React from 'react';
import { Moon, Sun } from 'lucide-react';
import type { TruckShift } from '../types/fleet';
import { formatNumber } from '../utils/calculations';
import {
  formatArabicDate,
  parseTime12Arabic,
  toMinutesFromMidnight,
} from '../utils/time';

interface ShiftTimelineProps {
  date: string;
  dayShift?: TruckShift;
  eveningShift?: TruckShift;
  isToday: boolean;
  now: Date;
}

const WINDOW_START = 8 * 60; // 08:00
const WINDOW_MINUTES = 24 * 60;

function band(shift: TruckShift | undefined): { left: number; width: number } | null {
  if (!shift?.start_time || !shift?.end_time) return null;
  const start = parseTime12Arabic(shift.start_time);
  const end = parseTime12Arabic(shift.end_time);
  if (!start || !end) return null;

  let startMinutes = toMinutesFromMidnight(start);
  let endMinutes = toMinutesFromMidnight(end);
  if (endMinutes <= startMinutes) endMinutes += WINDOW_MINUTES;
  if (startMinutes < WINDOW_START) startMinutes += WINDOW_MINUTES;
  if (endMinutes <= startMinutes) endMinutes += WINDOW_MINUTES;

  const left = ((startMinutes - WINDOW_START) / WINDOW_MINUTES) * 100;
  const right = ((endMinutes - WINDOW_START) / WINDOW_MINUTES) * 100;
  const clampedLeft = Math.max(0, Math.min(100, left));
  const clampedRight = Math.max(0, Math.min(100, right));
  if (clampedRight - clampedLeft < 0.4) return null;
  return { left: clampedLeft, width: clampedRight - clampedLeft };
}

function nowBand(now: Date): number {
  const minutes = now.getHours() * 60 + now.getMinutes();
  return ((minutes - WINDOW_START + WINDOW_MINUTES) % WINDOW_MINUTES) / WINDOW_MINUTES * 100;
}

export const ShiftTimeline: React.FC<ShiftTimelineProps> = ({
  date,
  dayShift,
  eveningShift,
  isToday,
  now,
}) => {
  const day = band(dayShift);
  const evening = band(eveningShift);
  const total = (dayShift?.truck_hours ?? 0) + (eveningShift?.truck_hours ?? 0);
  const nowPosition = isToday ? nowBand(now) : null;

  const ariaParts = [`مسار ورديات ${formatArabicDate(date)}`];
  if (dayShift) {
    ariaParts.push(
      `نهاري ${dayShift.start_time ?? ''} إلى ${dayShift.end_time ?? ''}`
    );
  }
  if (eveningShift) {
    ariaParts.push(
      `سهرة ${eveningShift.start_time ?? ''} إلى ${eveningShift.end_time ?? ''}`
    );
  }
  ariaParts.push(`إجمالي ${formatNumber(total)} ساعة`);

  return (
    <div className="shift-timeline" role="group" aria-label={ariaParts.join('، ')}>
      <div className="shift-timeline__head">
        <div>
          <p className="shift-timeline__eyebrow">مسار اليوم</p>
          <p className="shift-timeline__date">{formatArabicDate(date)}</p>
        </div>
        <div className="shift-timeline__total">
          <span className="shift-timeline__total-value">{formatNumber(total)}</span>
          <span className="shift-timeline__total-unit">ساعة</span>
        </div>
      </div>

      <div className="shift-timeline__chart" dir="ltr">
        <div className="shift-timeline__sky" aria-hidden="true">
          <Sun />
          <Moon />
        </div>

        <div className="shift-timeline__track">
          <div className="shift-timeline__ticks" aria-hidden="true" />
          {day && (
            <div
              className="shift-timeline__band shift-timeline__band--day"
              style={{ left: `${day.left}%`, width: `${day.width}%` }}
              title="الوردية النهارية"
            >
              {day.width > 9 && <span>نهاري</span>}
            </div>
          )}
          {evening && (
            <div
              className="shift-timeline__band shift-timeline__band--evening"
              style={{ left: `${evening.left}%`, width: `${evening.width}%` }}
              title="السهرة"
            >
              {evening.width > 9 && <span>سهرة</span>}
            </div>
          )}
          {!day && !evening && (
            <p className="shift-timeline__empty">لا توجد ورديات مسجلة بعد</p>
          )}
          {nowPosition !== null && (
            <div
              className="shift-timeline__now"
              style={{ left: `${nowPosition}%` }}
              aria-hidden="true"
            >
              <span />
            </div>
          )}
        </div>

        <div className="shift-timeline__labels" aria-hidden="true">
          <span>8 ص</span>
          <span>4 م</span>
          <span>12 ص</span>
          <span>8 ص</span>
        </div>
      </div>
    </div>
  );
};
