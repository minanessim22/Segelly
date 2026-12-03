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

export interface TruckShift extends SyncMetadata {
  date: string; // YYYY-MM-DD
  driver_id: string;
  truck_hours: number;
  driver_hours: number;
  notes: string;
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
}

export type AppTab = 'crane' | 'truck' | 'fuel' | 'oil' | 'reports';
