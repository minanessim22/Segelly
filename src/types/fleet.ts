export interface SyncMetadata {
  id: string;
  created_at: string;
  is_synced: boolean;
}

export type CraneInputMode = 'timer' | 'range' | 'direct';

export interface CraneLog extends SyncMetadata {
  date: string; // YYYY-MM-DD
  mode: CraneInputMode;
  start_time: string | null; // 12-hour format with ص / م
  end_time: string | null; // 12-hour format with ص / م
  duration_hours: number;
  notes: string;
}

export interface ActiveCraneTimer {
  start_timestamp: number;
  date: string; // YYYY-MM-DD
  notes: string;
}

export type DriverPayType = 'daily' | 'hourly';

export interface Driver extends SyncMetadata {
  name: string;
  phone: string;
  pay_type: DriverPayType;
  rate: number;
  is_active: boolean;
}

export type TruckShiftType = 'day' | 'evening';

export interface TruckShift extends SyncMetadata {
  date: string; // YYYY-MM-DD
  /**
   * Older snapshots have no shift_type. Those rows are treated as day shifts.
   */
  shift_type?: TruckShiftType;
  driver_id: string;
  start_time?: string | null; // 12-hour format with ص / م
  end_time?: string | null; // 12-hour format with ص / م
  truck_hours: number;
  driver_hours: number;
  /** Legacy field kept for backward compatibility; the shift UI no longer uses it. */
  notes?: string;
}

export interface FuelLog extends SyncMetadata {
  date: string; // YYYY-MM-DD
  liters: number;
  cost: number;
  odometer: number;
  notes: string;
}

export interface OilChange extends SyncMetadata {
  date: string; // YYYY-MM-DD
  oil_type: string;
  filter_changed: boolean;
  current_km: number;
  next_due_km: number;
  cost: number;
  notes?: string;
}

export type DateFilterPreset = 'today' | 'week' | 'month' | 'custom';

export interface ReportFilter {
  preset: DateFilterPreset;
  customFrom: string;
  customTo: string;
  driverId: string; // 'all' or specific driver ID
}

export interface FleetDatabaseSnapshot {
  crane_logs: CraneLog[];
  drivers: Driver[];
  truck_shifts: TruckShift[];
  fuel_logs: FuelLog[];
  oil_changes: OilChange[];
  active_crane_timer: ActiveCraneTimer | null;
  /** The driver used to auto-create each new day's standard 8–4 shift. */
  truck_default_driver_id?: string | null;
  /** Prevents re-creating a deleted auto shift on the same date. */
  last_truck_auto_date?: string | null;
}

export type AppTab = 'crane' | 'truck' | 'fuel' | 'oil' | 'reports';
