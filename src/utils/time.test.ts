import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysIso,
  calculateRangeDurationHours,
  dateToTime12,
  formatArabicDate,
  formatArabicMonthYear,
  formatDurationHMS,
  formatTime12Arabic,
  getMonthRange,
  parseTime12Arabic,
} from './time';

test('formats 12-hour times in Arabic AM/PM (ص/م)', () => {
  assert.equal(formatTime12Arabic({ hour: 8, minute: 5, period: 'AM' }), '08:05 ص');
  assert.equal(formatTime12Arabic({ hour: 12, minute: 30, period: 'PM' }), '12:30 م');
});

test('converts JS Date hours accurately to 12-hour representation', () => {
  const midnight = new Date(2026, 5, 1, 0, 15);
  assert.deepEqual(dateToTime12(midnight), { hour: 12, minute: 15, period: 'AM' });

  const noon = new Date(2026, 5, 1, 12, 0);
  assert.deepEqual(dateToTime12(noon), { hour: 12, minute: 0, period: 'PM' });

  const evening = new Date(2026, 5, 1, 20, 45);
  assert.deepEqual(dateToTime12(evening), { hour: 8, minute: 45, period: 'PM' });
});

test('calculates daytime and overnight midnight-crossing shift durations accurately', () => {
  // Daytime: 08:00 ص -> 04:30 م = 8.5 hours
  assert.equal(
    calculateRangeDurationHours(
      { hour: 8, minute: 0, period: 'AM' },
      { hour: 4, minute: 30, period: 'PM' }
    ),
    8.5
  );

  // Overnight crossing midnight: 08:00 م -> 02:30 ص = 6.5 hours
  assert.equal(
    calculateRangeDurationHours(
      { hour: 8, minute: 0, period: 'PM' },
      { hour: 2, minute: 30, period: 'AM' }
    ),
    6.5
  );

  // Identical times yield 0
  assert.equal(
    calculateRangeDurationHours(
      { hour: 9, minute: 0, period: 'AM' },
      { hour: 9, minute: 0, period: 'AM' }
    ),
    0
  );
});

test('formats elapsed milliseconds as HH:MM:SS', () => {
  assert.equal(formatDurationHMS(3661_000), '01:01:01');
  assert.equal(formatDurationHMS(0), '00:00:00');
});

test('formats Arabic dates with Latin digits for consistency with the UI', () => {
  const formatted = formatArabicDate('2026-12-04');
  assert.match(formatted, /2026/);
  assert.match(formatted, /4/);
  assert.doesNotMatch(formatted, /٢٠٢٦/);
});

test('parses stored 12-hour Arabic times back into picker values', () => {
  assert.deepEqual(parseTime12Arabic('08:00 ص'), { hour: 8, minute: 0, period: 'AM' });
  assert.deepEqual(parseTime12Arabic('12:00 ص'), { hour: 12, minute: 0, period: 'AM' });
  assert.deepEqual(parseTime12Arabic('05:30 م'), { hour: 5, minute: 30, period: 'PM' });
  assert.equal(parseTime12Arabic(''), null);
  assert.equal(parseTime12Arabic(null), null);
});

test('builds accurate month ranges for payroll reports, including leap years', () => {
  assert.deepEqual(getMonthRange('2026-12'), { from: '2026-12-01', to: '2026-12-31' });
  assert.deepEqual(getMonthRange('2026-02'), { from: '2026-02-01', to: '2026-02-28' });
  assert.deepEqual(getMonthRange('2024-02'), { from: '2024-02-01', to: '2024-02-29' });
  assert.match(formatArabicMonthYear('2026-12'), /2026/);
  assert.match(formatArabicMonthYear('2026-12'), /ديسمبر/);
});

test('moves safely across day, month, and year boundaries', () => {
  assert.equal(addDaysIso('2026-12-31', 1), '2027-01-01');
  assert.equal(addDaysIso('2026-03-01', -1), '2026-02-28');
  assert.equal(addDaysIso('2024-02-28', 1), '2024-02-29');
});
