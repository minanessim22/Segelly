import test from 'node:test';
import assert from 'node:assert/strict';
import type { OperationsReport } from './calculations';
import { buildCsvContent, generateWhatsAppReport } from './export';

const report: OperationsReport = {
  dateFrom: '2026-12-01',
  dateTo: '2026-12-31',
  filteredCraneLogs: [
    {
      id: 'c1',
      created_at: '2026-12-04T08:00:00Z',
      is_synced: false,
      date: '2026-12-04',
      mode: 'range',
      start_time: '08:00 ص',
      end_time: '04:30 م',
      duration_hours: 8.5,
      notes: 'اختبار',
    },
  ],
  filteredTruckShifts: [],
  filteredFuelLogs: [],
  filteredOilChanges: [],
  totalCraneHours: 8.5,
  totalTruckOperatingHours: 0,
  totalDriverWorkedHours: 0,
  totalDriverWages: 0,
  internalDriverHours: 0,
  internalShiftsCount: 0,
  driverBreakdown: [],
  totalFuelLiters: 0,
  totalFuelCost: 0,
  averageKmPerLiter: null,
  totalOilCost: 0,
  totalExpenses: 0,
};

test('CSV export starts with a UTF-8 BOM and contains Arabic UTF-8 text', () => {
  const csv = buildCsvContent(report, []);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.match(csv, /تقرير تشغيل المعدات/);
  assert.match(csv, /08:00 ص/);
  assert.ok(csv.includes('\r\n'));
});

test('WhatsApp report includes crane hours and Arabic summary', () => {
  const text = generateWhatsAppReport(report);
  assert.match(text, /تقرير تشغيل المعدات/);
  assert.match(text, /8\.5/);
});
