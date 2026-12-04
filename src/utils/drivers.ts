import type { Driver, TruckShift } from '../types/fleet';

export const SELF_DRIVER_ID = 'internal:self';
export const FATHER_DRIVER_ID = 'internal:father';

export const INTERNAL_DRIVERS = [
  { id: SELF_DRIVER_ID, label: 'أنا' },
  { id: FATHER_DRIVER_ID, label: 'والدي' },
] as const;

export function isInternalDriver(driverId: string | null | undefined): boolean {
  return driverId === SELF_DRIVER_ID || driverId === FATHER_DRIVER_ID;
}

export function internalDriverLabel(driverId: string): string | null {
  return INTERNAL_DRIVERS.find((driver) => driver.id === driverId)?.label ?? null;
}

export function driverDisplayName(
  driverId: string,
  drivers: Driver[],
  fallback = 'سائق'
): string {
  return (
    drivers.find((driver) => driver.id === driverId)?.name ??
    internalDriverLabel(driverId) ??
    fallback
  );
}

export function isDayShift(shift: TruckShift): boolean {
  return !shift.shift_type || shift.shift_type === 'day';
}

export function isEveningShift(shift: TruckShift): boolean {
  return shift.shift_type === 'evening';
}
