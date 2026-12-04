import type {
  CraneLog,
  DateFilterPreset,
  Driver,
  FuelLog,
  OilChange,
  ReportFilter,
  TruckShift,
} from '../types/fleet';
import { getLocalDateString, pad2 } from './time';
import { isEveningShift, isInternalDriver } from './drivers';

/** عدد ساعات اليوم العادي المقابلة لليومية؛ السهرة تُحسب بنسبة (اليومية ÷ 8) للساعة. */
export const DAILY_WAGE_HOURS = 8;

export interface FuelEfficiencyEntry {
  kmDriven: number;
  kmPerLiter: number;
}

export interface MaintenanceStatus {
  status: 'none' | 'ok' | 'due_soon' | 'overdue';
  isAlert: boolean;
  latestOdometer: number | null;
  latestOilChange: OilChange | null;
  remainingKm: number | null;
}

export interface DriverReportRow {
  driver: Driver;
  shiftsCount: number;
  distinctDaysCount: number;
  totalDriverHours: number;
  totalTruckHours: number;
  eveningHours: number;
  eveningWage: number;
  totalWage: number;
}

export interface OperationsReport {
  dateFrom: string;
  dateTo: string;
  filteredCraneLogs: CraneLog[];
  filteredTruckShifts: TruckShift[];
  filteredFuelLogs: FuelLog[];
  filteredOilChanges: OilChange[];
  totalCraneHours: number;
  totalTruckOperatingHours: number;
  totalDriverWorkedHours: number;
  totalDriverWages: number;
  internalDriverHours: number;
  internalShiftsCount: number;
  driverBreakdown: DriverReportRow[];
  totalFuelLiters: number;
  totalFuelCost: number;
  averageKmPerLiter: number | null;
  totalOilCost: number;
  totalExpenses: number;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function formatCurrencyEGP(amount: number): string {
  return `${Math.round(amount).toLocaleString('en-US')} ج.م`;
}

export function formatNumber(value: number): string {
  return value.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

/**
 * Computes fuel efficiency (km per liter) between consecutive odometer readings.
 * Uses full-tank segment formula: (current.odometer - prev.odometer) / current.liters.
 */
export function calculateFuelEfficiency(fuelLogs: FuelLog[]): {
  byId: Record<string, FuelEfficiencyEntry | null>;
  averageKmPerLiter: number | null;
} {
  const sorted = [...fuelLogs].sort((a, b) => {
    if (a.odometer !== b.odometer) return a.odometer - b.odometer;
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.created_at.localeCompare(b.created_at);
  });

  const byId: Record<string, FuelEfficiencyEntry | null> = {};
  let totalSegmentKm = 0;
  let totalSegmentLiters = 0;

  for (let i = 0; i < sorted.length; i++) {
    const curr = sorted[i];
    if (i === 0) {
      byId[curr.id] = null;
      continue;
    }
    const prev = sorted[i - 1];
    const kmDriven = curr.odometer - prev.odometer;
    if (kmDriven <= 0 || curr.liters <= 0) {
      byId[curr.id] = null;
      continue;
    }
    const kmPerLiter = round2(kmDriven / curr.liters);
    byId[curr.id] = { kmDriven, kmPerLiter };
    totalSegmentKm += kmDriven;
    totalSegmentLiters += curr.liters;
  }

  const averageKmPerLiter =
    totalSegmentLiters > 0 && totalSegmentKm > 0
      ? round2(totalSegmentKm / totalSegmentLiters)
      : null;

  return { byId, averageKmPerLiter };
}

/**
 * Compares the highest odometer reading across fuel_logs and oil_changes
 * against the most recent oil change's next_due_km.
 * Triggers an alert whenever remaining distance <= 300 km or overdue.
 */
export function getMaintenanceStatus(
  fuelLogs: FuelLog[],
  oilChanges: OilChange[]
): MaintenanceStatus {
  const fuelMax = fuelLogs.reduce<number | null>(
    (max, log) => (max === null || log.odometer > max ? log.odometer : max),
    null
  );
  const oilMax = oilChanges.reduce<number | null>(
    (max, log) => (max === null || log.current_km > max ? log.current_km : max),
    null
  );

  let latestOdometer: number | null = null;
  if (fuelMax !== null && oilMax !== null) {
    latestOdometer = Math.max(fuelMax, oilMax);
  } else {
    latestOdometer = fuelMax ?? oilMax;
  }

  if (oilChanges.length === 0) {
    return {
      status: 'none',
      isAlert: false,
      latestOdometer,
      latestOilChange: null,
      remainingKm: null,
    };
  }

  const sortedOil = [...oilChanges].sort((a, b) => {
    if (b.current_km !== a.current_km) return b.current_km - a.current_km;
    if (b.date !== a.date) return b.date.localeCompare(a.date);
    return b.created_at.localeCompare(a.created_at);
  });

  const latestOilChange = sortedOil[0];
  const effectiveOdo = latestOdometer ?? latestOilChange.current_km;
  const remainingKm = latestOilChange.next_due_km - effectiveOdo;

  if (remainingKm <= 0) {
    return {
      status: 'overdue',
      isAlert: true,
      latestOdometer: effectiveOdo,
      latestOilChange,
      remainingKm,
    };
  }

  if (remainingKm <= 300) {
    return {
      status: 'due_soon',
      isAlert: true,
      latestOdometer: effectiveOdo,
      latestOilChange,
      remainingKm,
    };
  }

  return {
    status: 'ok',
    isAlert: false,
    latestOdometer: effectiveOdo,
    latestOilChange,
    remainingKm,
  };
}

export function getDateRangeBounds(
  preset: DateFilterPreset,
  customFrom: string,
  customTo: string,
  referenceDate: Date = new Date()
): { from: string; to: string } {
  const today = getLocalDateString(referenceDate);

  if (preset === 'today') {
    return { from: today, to: today };
  }

  if (preset === 'week') {
    // Week starts on Saturday (day 6 in JS Date) in Egypt/MENA operations
    const dayOfWeek = referenceDate.getDay(); // 0=Sun..6=Sat
    const daysSinceSaturday = (dayOfWeek + 1) % 7;
    const start = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate() - daysSinceSaturday
    );
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
    return {
      from: getLocalDateString(start),
      to: getLocalDateString(end),
    };
  }

  if (preset === 'month') {
    const year = referenceDate.getFullYear();
    const month = referenceDate.getMonth();
    const lastDay = new Date(year, month + 1, 0).getDate();
    return {
      from: `${year}-${pad2(month + 1)}-01`,
      to: `${year}-${pad2(month + 1)}-${pad2(lastDay)}`,
    };
  }

  // custom
  const from = customFrom || today;
  const to = customTo || today;
  return from <= to ? { from, to } : { from: to, to: from };
}

function isWithinRange(dateStr: string, from: string, to: string): boolean {
  return dateStr >= from && dateStr <= to;
}

export function computeOperationsReport(params: {
  craneLogs: CraneLog[];
  drivers: Driver[];
  truckShifts: TruckShift[];
  fuelLogs: FuelLog[];
  oilChanges: OilChange[];
  filter: ReportFilter;
  referenceDate?: Date;
}): OperationsReport {
  const { craneLogs, drivers, truckShifts, fuelLogs, oilChanges, filter, referenceDate } = params;
  const { from, to } = getDateRangeBounds(
    filter.preset,
    filter.customFrom,
    filter.customTo,
    referenceDate
  );

  const filteredCraneLogs = craneLogs
    .filter((log) => isWithinRange(log.date, from, to))
    .sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));

  const shiftsInDateRange = truckShifts.filter((s) => isWithinRange(s.date, from, to));
  const filteredTruckShifts = (
    filter.driverId === 'all'
      ? shiftsInDateRange
      : shiftsInDateRange.filter((s) => s.driver_id === filter.driverId)
  ).sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at));

  const filteredFuelLogs = fuelLogs
    .filter((f) => isWithinRange(f.date, from, to))
    .sort((a, b) => b.date.localeCompare(a.date) || b.odometer - a.odometer);

  const filteredOilChanges = oilChanges
    .filter((o) => isWithinRange(o.date, from, to))
    .sort((a, b) => b.date.localeCompare(a.date) || b.current_km - a.current_km);

  const totalCraneHours = round2(
    filteredCraneLogs.reduce((sum, l) => sum + l.duration_hours, 0)
  );
  const totalTruckOperatingHours = round2(
    filteredTruckShifts.reduce((sum, s) => sum + s.truck_hours, 0)
  );
  const totalDriverWorkedHours = round2(
    filteredTruckShifts.reduce((sum, s) => sum + s.driver_hours, 0)
  );

  const driverMap = new Map<string, Driver>(drivers.map((d) => [d.id, d]));
  const shiftsByDriver = new Map<string, TruckShift[]>();

  for (const shift of filteredTruckShifts) {
    if (isInternalDriver(shift.driver_id)) continue;
    const existing = shiftsByDriver.get(shift.driver_id) ?? [];
    existing.push(shift);
    shiftsByDriver.set(shift.driver_id, existing);
  }

  const driverBreakdown: DriverReportRow[] = [];
  for (const [driverId, list] of shiftsByDriver.entries()) {
    const driver = driverMap.get(driverId) ?? {
      id: driverId,
      created_at: '',
      is_synced: false,
      name: 'سائق محذوف',
      phone: '',
      pay_type: 'daily',
      rate: 0,
      is_active: false,
    };
    const distinctDays = new Set(list.map((s) => s.date));
    const totalDriverHours = round2(list.reduce((sum, s) => sum + s.driver_hours, 0));
    const totalTruckHours = round2(list.reduce((sum, s) => sum + s.truck_hours, 0));

    // السائق اليومي: اليومية مرة لكل يوم له فيه وردية نهارية، والسهرة تُضاف عليها بالساعة.
    // (لو سائق اشتغل سهرة فقط في يوم، يُحسب له ساعات السهرة بدون يومية كاملة.)
    const dayShiftDates = new Set(list.filter((s) => !isEveningShift(s)).map((s) => s.date));
    const eveningHours = round2(
      list.filter(isEveningShift).reduce((sum, s) => sum + s.driver_hours, 0)
    );
    const eveningWage =
      driver.pay_type === 'hourly'
        ? 0
        : round2((eveningHours * driver.rate) / DAILY_WAGE_HOURS);
    const totalWage =
      driver.pay_type === 'hourly'
        ? round2(totalDriverHours * driver.rate)
        : round2(dayShiftDates.size * driver.rate + eveningWage);

    driverBreakdown.push({
      driver,
      shiftsCount: list.length,
      distinctDaysCount: distinctDays.size,
      totalDriverHours,
      totalTruckHours,
      eveningHours,
      eveningWage,
      totalWage,
    });
  }

  driverBreakdown.sort((a, b) => b.totalWage - a.totalWage || b.totalDriverHours - a.totalDriverHours);

  const totalDriverWages = round2(
    driverBreakdown.reduce((sum, row) => sum + row.totalWage, 0)
  );
  const internalShifts = filteredTruckShifts.filter((shift) => isInternalDriver(shift.driver_id));
  const internalDriverHours = round2(
    internalShifts.reduce((sum, shift) => sum + shift.driver_hours, 0)
  );
  const internalShiftsCount = internalShifts.length;
  const totalFuelLiters = round2(
    filteredFuelLogs.reduce((sum, f) => sum + f.liters, 0)
  );
  const totalFuelCost = round2(
    filteredFuelLogs.reduce((sum, f) => sum + f.cost, 0)
  );
  const { averageKmPerLiter } = calculateFuelEfficiency(filteredFuelLogs);
  const totalOilCost = round2(
    filteredOilChanges.reduce((sum, o) => sum + o.cost, 0)
  );
  const totalExpenses = round2(totalDriverWages + totalFuelCost + totalOilCost);

  return {
    dateFrom: from,
    dateTo: to,
    filteredCraneLogs,
    filteredTruckShifts,
    filteredFuelLogs,
    filteredOilChanges,
    totalCraneHours,
    totalTruckOperatingHours,
    totalDriverWorkedHours,
    totalDriverWages,
    internalDriverHours,
    internalShiftsCount,
    driverBreakdown,
    totalFuelLiters,
    totalFuelCost,
    averageKmPerLiter,
    totalOilCost,
    totalExpenses,
  };
}
