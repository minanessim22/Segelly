import test from 'node:test';
import assert from 'node:assert/strict';
import type { CraneLog, Driver, FuelLog, OilChange, TruckShift } from '../types/fleet';
import {
  calculateFuelEfficiency,
  computeOperationsReport,
  getMaintenanceStatus,
} from './calculations';
import { FATHER_DRIVER_ID, SELF_DRIVER_ID } from './drivers';

test('calculates km per liter between consecutive odometer readings', () => {
  const logs: FuelLog[] = [
    {
      id: 'f1',
      created_at: '2026-12-01T08:00:00Z',
      is_synced: false,
      date: '2026-12-01',
      liters: 45,
      cost: 607.5,
      odometer: 145000,
      notes: '',
    },
    {
      id: 'f2',
      created_at: '2026-12-02T08:00:00Z',
      is_synced: false,
      date: '2026-12-02',
      liters: 40,
      cost: 540,
      odometer: 145320,
      notes: '',
    },
  ];

  const { byId, averageKmPerLiter } = calculateFuelEfficiency(logs);
  assert.equal(byId['f1'], null);
  assert.deepEqual(byId['f2'], { kmDriven: 320, kmPerLiter: 8 });
  assert.equal(averageKmPerLiter, 8);
});

test('triggers maintenance alert when remaining distance <= 300 km or overdue', () => {
  const oilChanges: OilChange[] = [
    {
      id: 'o1',
      created_at: '2026-11-10T10:00:00Z',
      is_synced: false,
      date: '2026-11-10',
      oil_type: 'زيت 5000 كم',
      filter_changed: true,
      current_km: 140500,
      next_due_km: 145500,
      cost: 1200,
    },
  ];

  const okFuel: FuelLog[] = [
    {
      id: 'f1',
      created_at: '2026-11-25T10:00:00Z',
      is_synced: false,
      date: '2026-11-25',
      liters: 40,
      cost: 540,
      odometer: 145000,
      notes: '',
    },
  ];

  const statusOk = getMaintenanceStatus(okFuel, oilChanges);
  assert.equal(statusOk.isAlert, false);
  assert.equal(statusOk.status, 'ok');
  assert.equal(statusOk.remainingKm, 500);

  const dueSoonFuel: FuelLog[] = [
    { ...okFuel[0], odometer: 145250 },
  ];
  const statusDueSoon = getMaintenanceStatus(dueSoonFuel, oilChanges);
  assert.equal(statusDueSoon.isAlert, true);
  assert.equal(statusDueSoon.status, 'due_soon');
  assert.equal(statusDueSoon.remainingKm, 250);

  const overdueFuel: FuelLog[] = [
    { ...okFuel[0], odometer: 145600 },
  ];
  const statusOverdue = getMaintenanceStatus(overdueFuel, oilChanges);
  assert.equal(statusOverdue.isAlert, true);
  assert.equal(statusOverdue.status, 'overdue');
  assert.equal(statusOverdue.remainingKm, -100);
});

test('separates truck operating hours from split driver hours and calculates daily vs hourly wages', () => {
  const drivers: Driver[] = [
    {
      id: 'd1',
      created_at: '2026-11-01T08:00:00Z',
      is_synced: false,
      name: 'أحمد محمود',
      phone: '01000000001',
      pay_type: 'daily',
      rate: 400,
      is_active: true,
    },
    {
      id: 'd2',
      created_at: '2026-11-01T08:00:00Z',
      is_synced: false,
      name: 'سعيد حسن',
      phone: '01000000002',
      pay_type: 'hourly',
      rate: 60,
      is_active: false, // Inactive driver must still appear in historical reports
    },
  ];

  const truckShifts: TruckShift[] = [
    {
      id: 's1',
      created_at: '2026-12-03T08:00:00Z',
      is_synced: false,
      date: '2026-12-03',
      driver_id: 'd1',
      truck_hours: 10,
      driver_hours: 6,
      notes: 'وردية صباحية',
    },
    {
      id: 's2',
      created_at: '2026-12-03T16:00:00Z',
      is_synced: false,
      date: '2026-12-03',
      driver_id: 'd2',
      truck_hours: 0, // Split shift on same vehicle without inflating truck_hours
      driver_hours: 4,
      notes: 'وردية مسائية',
    },
  ];

  const craneLogs: CraneLog[] = [
    {
      id: 'c1',
      created_at: '2026-12-03T12:00:00Z',
      is_synced: false,
      date: '2026-12-03',
      mode: 'direct',
      start_time: null,
      end_time: null,
      duration_hours: 8.5,
      notes: 'موقع التجمع',
    },
  ];

  const report = computeOperationsReport({
    craneLogs,
    drivers,
    truckShifts,
    fuelLogs: [],
    oilChanges: [],
    filter: {
      preset: 'today',
      customFrom: '2026-12-03',
      customTo: '2026-12-03',
      driverId: 'all',
    },
    referenceDate: new Date(2026, 11, 3),
  });

  assert.equal(report.totalCraneHours, 8.5);
  assert.equal(report.totalTruckOperatingHours, 10);
  assert.equal(report.totalDriverWorkedHours, 10);
  assert.equal(report.driverBreakdown.length, 2);
  const d1Row = report.driverBreakdown.find((r) => r.driver.id === 'd1');
  const d2Row = report.driverBreakdown.find((r) => r.driver.id === 'd2');
  assert.equal(d1Row?.totalWage, 400); // 1 day * 400
  assert.equal(d2Row?.totalWage, 240); // 4 hours * 60
  assert.equal(report.totalDriverWages, 640);
});

test('keeps owner and father evening shifts out of driver wages while counting truck hours', () => {
  const drivers: Driver[] = [
    {
      id: 'd1',
      created_at: '2026-11-01T08:00:00Z',
      is_synced: false,
      name: 'أحمد محمود',
      phone: '',
      pay_type: 'daily',
      rate: 400,
      is_active: true,
    },
  ];

  const truckShifts: TruckShift[] = [
    {
      id: 'day-1',
      created_at: '2026-12-03T08:00:00Z',
      is_synced: false,
      date: '2026-12-03',
      shift_type: 'day',
      driver_id: 'd1',
      start_time: '08:00 ص',
      end_time: '04:00 م',
      truck_hours: 8,
      driver_hours: 8,
    },
    {
      id: 'evening-owner',
      created_at: '2026-12-03T16:00:00Z',
      is_synced: false,
      date: '2026-12-03',
      shift_type: 'evening',
      driver_id: SELF_DRIVER_ID,
      start_time: '04:00 م',
      end_time: '12:00 ص',
      truck_hours: 8,
      driver_hours: 8,
    },
    {
      id: 'evening-father',
      created_at: '2026-12-04T16:00:00Z',
      is_synced: false,
      date: '2026-12-04',
      shift_type: 'evening',
      driver_id: FATHER_DRIVER_ID,
      start_time: '05:00 م',
      end_time: '12:00 ص',
      truck_hours: 7,
      driver_hours: 7,
    },
  ];

  const report = computeOperationsReport({
    craneLogs: [],
    drivers,
    truckShifts,
    fuelLogs: [],
    oilChanges: [],
    filter: {
      preset: 'custom',
      customFrom: '2026-12-03',
      customTo: '2026-12-04',
      driverId: 'all',
    },
    referenceDate: new Date(2026, 11, 4),
  });

  assert.equal(report.totalTruckOperatingHours, 23);
  assert.equal(report.totalDriverWorkedHours, 23);
  assert.equal(report.driverBreakdown.length, 1);
  assert.equal(report.totalDriverWages, 400);
  assert.equal(report.internalShiftsCount, 2);
  assert.equal(report.internalDriverHours, 15);
});

test('adds evening shift pay on top of the daily wage for daily drivers (rate / 8 per hour)', () => {
  const drivers: Driver[] = [
    {
      id: 'd1',
      created_at: '2026-11-01T08:00:00Z',
      is_synced: false,
      name: 'أحمد محمود',
      phone: '',
      pay_type: 'daily',
      rate: 250,
      is_active: true,
    },
  ];

  const truckShifts: TruckShift[] = [
    {
      id: 'day',
      created_at: '2026-12-03T08:00:00Z',
      is_synced: false,
      date: '2026-12-03',
      shift_type: 'day',
      driver_id: 'd1',
      start_time: '08:00 ص',
      end_time: '04:00 م',
      truck_hours: 8,
      driver_hours: 8,
    },
    {
      id: 'evening',
      created_at: '2026-12-03T16:00:00Z',
      is_synced: false,
      date: '2026-12-03',
      shift_type: 'evening',
      driver_id: 'd1',
      start_time: '04:00 م',
      end_time: '12:00 ص',
      truck_hours: 8,
      driver_hours: 8,
    },
  ];

  const report = computeOperationsReport({
    craneLogs: [],
    drivers,
    truckShifts,
    fuelLogs: [],
    oilChanges: [],
    filter: {
      preset: 'today',
      customFrom: '2026-12-03',
      customTo: '2026-12-03',
      driverId: 'all',
    },
    referenceDate: new Date(2026, 11, 3),
  });

  const row = report.driverBreakdown[0];
  assert.equal(row.distinctDaysCount, 1);
  assert.equal(row.eveningHours, 8);
  assert.equal(row.eveningWage, 250);
  assert.equal(row.totalWage, 500); // 250 يومية + 250 سهرة
  assert.equal(report.totalDriverWages, 500);
});
