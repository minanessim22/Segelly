import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Cloud,
  Construction,
  Fuel,
  HardDrive,
  Truck,
  Wrench,
} from 'lucide-react';
import { CraneView } from './components/CraneView';
import { DataSettingsSheet } from './components/DataSettingsSheet';
import { FuelView } from './components/FuelView';
import { MaintenanceBanner } from './components/MaintenanceBanner';
import { OilView } from './components/OilView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ReportsView } from './components/ReportsView';
import { TruckDriversView } from './components/TruckDriversView';
import {
  createSyncFields,
  loadSnapshotAsync,
  persistSnapshot,
  readSnapshotSync,
} from './db/storage';
import { useFirebaseBackup } from './hooks/useFirebaseBackup';
import type {
  AppTab,
  CraneLog,
  Driver,
  FleetDatabaseSnapshot,
  FuelLog,
  OilChange,
  TruckShift,
} from './types/fleet';
import { formatNumber, getMaintenanceStatus } from './utils/calculations';
import { isDayShift } from './utils/drivers';
import {
  calculateElapsedDurationHours,
  addDaysIso,
  formatArabicDate,
  formatTime12Arabic,
  formatTimestamp12Arabic,
  getLocalDateString,
} from './utils/time';
import { tapFeedback } from './utils/haptics';

const NAV_ITEMS: { id: AppTab; label: string; shortLabel: string; icon: typeof Construction }[] = [
  { id: 'crane', label: 'الونش', shortLabel: 'الونش', icon: Construction },
  { id: 'truck', label: 'الربع نقل', shortLabel: 'الربع نقل', icon: Truck },
  { id: 'fuel', label: 'السولار', shortLabel: 'السولار', icon: Fuel },
  { id: 'oil', label: 'الصيانة', shortLabel: 'الصيانة', icon: Wrench },
  { id: 'reports', label: 'التقارير', shortLabel: 'التقارير', icon: BarChart3 },
];

function sumHours(values: number[]): number {
  return Math.round(values.reduce((total, value) => total + value, 0) * 100) / 100;
}

export default function App() {
  const [snapshot, setSnapshot] = useState<FleetDatabaseSnapshot>(() => readSnapshotSync());
  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    if (typeof window === 'undefined') return 'crane';
    const requested = new URLSearchParams(window.location.search).get('tab');
    return NAV_ITEMS.some((item) => item.id === requested) ? (requested as AppTab) : 'crane';
  });
  const [hydrated, setHydrated] = useState(false);
  const [todayKey, setTodayKey] = useState<string>(() => getLocalDateString());
  const [dataSettingsOpen, setDataSettingsOpen] = useState(false);
  const [autoLogMessage, setAutoLogMessage] = useState<string | null>(null);
  const cloudBackup = useFirebaseBackup(snapshot, hydrated);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = getLocalDateString();
      setTodayKey((previous) => (previous === next ? previous : next));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    try {
      const url = new URL(window.location.href);
      if (activeTab === 'crane') {
        url.searchParams.delete('tab');
      } else {
        url.searchParams.set('tab', activeTab);
      }
      window.history.replaceState(null, '', url);
    } catch {
      // URL state is a convenience, never required for the app to work.
    }
  }, [activeTab]);

  // Hydrate from IndexedDB on mount so IDB and localStorage stay synchronized.
  useEffect(() => {
    let mounted = true;
    void loadSnapshotAsync().then((idbSnap) => {
      if (mounted) {
        setSnapshot(idbSnap);
        setHydrated(true);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Ask the browser to keep the local database durable when possible.
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => undefined);
    }
  }, []);

  const updateSnapshot = useCallback(
    (updater: (prev: FleetDatabaseSnapshot) => FleetDatabaseSnapshot) => {
      setSnapshot((prev) => {
        const next = updater(prev);
        persistSnapshot(next);
        return next;
      });
    },
    []
  );

  // Automatic day log: create the standard 8–4 day shift for the default driver
  // for today, and fill any missed days since the last automatic run. Evenings
  // remain manual because they happen only when there is a night job.
  useEffect(() => {
    if (!hydrated) return;
    const activeDrivers = snapshot.drivers.filter((driver) => driver.is_active);
    const defaultId =
      activeDrivers.find((driver) => driver.id === snapshot.truck_default_driver_id)?.id ??
      activeDrivers[0]?.id;
    if (!defaultId) return;

    const dayShiftDates = new Set(
      snapshot.truck_shifts.filter(isDayShift).map((shift) => shift.date)
    );
    const lastAuto = snapshot.last_truck_auto_date;
    const validLastAuto = lastAuto && /^\d{4}-\d{2}-\d{2}$/.test(lastAuto) ? lastAuto : null;
    const datesToCreate: string[] = [];

    if (validLastAuto && validLastAuto < todayKey) {
      let cursor = addDaysIso(validLastAuto, 1);
      while (cursor <= todayKey) {
        if (!dayShiftDates.has(cursor)) datesToCreate.push(cursor);
        cursor = addDaysIso(cursor, 1);
      }
    } else if (!validLastAuto && !dayShiftDates.has(todayKey)) {
      datesToCreate.push(todayKey);
    }

    if (datesToCreate.length > 0) {
      const startTime = formatTime12Arabic({ hour: 8, minute: 0, period: 'AM' });
      const endTime = formatTime12Arabic({ hour: 4, minute: 0, period: 'PM' });
      const autoShifts: TruckShift[] = datesToCreate.map((date) => ({
        ...createSyncFields(),
        date,
        shift_type: 'day',
        driver_id: defaultId,
        start_time: startTime,
        end_time: endTime,
        truck_hours: 8,
        driver_hours: 8,
      }));

      updateSnapshot((prev) => ({
        ...prev,
        truck_default_driver_id: defaultId,
        last_truck_auto_date: todayKey,
        truck_shifts: [...autoShifts, ...prev.truck_shifts],
      }));

      setAutoLogMessage(
        datesToCreate.length === 1
          ? `تم تسجيل وردية ${formatArabicDate(datesToCreate[0])} تلقائياً بالسائق الأساسي.`
          : `تم تسجيل ${
              datesToCreate.length === 2 ? 'يومين' : `${formatNumber(datesToCreate.length)} أيام`
            } تلقائياً بالسائق الأساسي، من ${formatArabicDate(
              datesToCreate[0]
            )} إلى ${formatArabicDate(datesToCreate[datesToCreate.length - 1])}.`
      );
      return;
    }

    // Keep the default driver and last-run marker in sync without recreating
    // a shift that the user deliberately deleted earlier today.
    if (
      snapshot.last_truck_auto_date !== todayKey ||
      snapshot.truck_default_driver_id !== defaultId
    ) {
      updateSnapshot((prev) => ({
        ...prev,
        truck_default_driver_id: defaultId,
        last_truck_auto_date: todayKey,
      }));
    }
  }, [
    hydrated,
    todayKey,
    snapshot.drivers,
    snapshot.truck_shifts,
    snapshot.truck_default_driver_id,
    snapshot.last_truck_auto_date,
    updateSnapshot,
  ]);

  useEffect(() => {
    if (!autoLogMessage) return;
    const timer = window.setTimeout(() => setAutoLogMessage(null), 9000);
    return () => window.clearTimeout(timer);
  }, [autoLogMessage]);

  const maintenance = useMemo(
    () => getMaintenanceStatus(snapshot.fuel_logs, snapshot.oil_changes),
    [snapshot.fuel_logs, snapshot.oil_changes]
  );

  // Reflect a live maintenance alert or running crane timer on the installed app icon.
  useEffect(() => {
    const badgeNavigator = window.navigator as Navigator & {
      setAppBadge?: (contents?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    const shouldBadge = maintenance.isAlert || Boolean(snapshot.active_crane_timer);
    if (shouldBadge) {
      const badgePromise = badgeNavigator.setAppBadge?.(1);
      if (badgePromise) void badgePromise.catch(() => undefined);
    } else {
      const clearPromise = badgeNavigator.clearAppBadge?.();
      if (clearPromise) void clearPromise.catch(() => undefined);
    }
  }, [maintenance.isAlert, snapshot.active_crane_timer]);

  const today = todayKey;
  const todayCraneHours = useMemo(
    () => sumHours(snapshot.crane_logs.filter((log) => log.date === today).map((log) => log.duration_hours)),
    [snapshot.crane_logs, today]
  );
  const todayTruckHours = useMemo(
    () => sumHours(snapshot.truck_shifts.filter((shift) => shift.date === today).map((shift) => shift.truck_hours)),
    [snapshot.truck_shifts, today]
  );
  const todayEveningHours = useMemo(
    () =>
      sumHours(
        snapshot.truck_shifts
          .filter((shift) => shift.date === today && shift.shift_type === 'evening')
          .map((shift) => shift.truck_hours)
      ),
    [snapshot.truck_shifts, today]
  );
  const activeDriversCount = snapshot.drivers.filter((driver) => driver.is_active).length;

  const handleStartTimer = (date: string, notes: string) => {
    updateSnapshot((prev) => ({
      ...prev,
      active_crane_timer: {
        start_timestamp: Date.now(),
        date,
        notes,
      },
    }));
  };

  const handleUpdateTimerNotes = (notes: string) => {
    updateSnapshot((prev) =>
      prev.active_crane_timer
        ? {
            ...prev,
            active_crane_timer: { ...prev.active_crane_timer, notes },
          }
        : prev
    );
  };

  const handleStopAndSaveTimer = () => {
    const endTs = Date.now();
    updateSnapshot((prev) => {
      if (!prev.active_crane_timer) return prev;
      const rawHours = calculateElapsedDurationHours(
        prev.active_crane_timer.start_timestamp,
        endTs
      );
      const durationHours = Math.max(0.01, rawHours);
      const newLog: CraneLog = {
        ...createSyncFields(),
        date: prev.active_crane_timer.date,
        mode: 'timer',
        start_time: formatTimestamp12Arabic(prev.active_crane_timer.start_timestamp),
        end_time: formatTimestamp12Arabic(endTs),
        duration_hours: durationHours,
        notes: prev.active_crane_timer.notes,
      };
      return {
        ...prev,
        active_crane_timer: null,
        crane_logs: [newLog, ...prev.crane_logs],
      };
    });
  };

  const handleCancelTimer = () => {
    updateSnapshot((prev) => ({
      ...prev,
      active_crane_timer: null,
    }));
  };

  const handleAddCraneLog = (entry: Omit<CraneLog, 'id' | 'created_at' | 'is_synced'>) => {
    const newLog: CraneLog = { ...createSyncFields(), ...entry };
    updateSnapshot((prev) => ({
      ...prev,
      crane_logs: [newLog, ...prev.crane_logs],
    }));
  };

  const handleDeleteCraneLog = (id: string) => {
    updateSnapshot((prev) => ({
      ...prev,
      crane_logs: prev.crane_logs.filter((log) => log.id !== id),
    }));
  };

  const handleAddDriver = (entry: Omit<Driver, 'id' | 'created_at' | 'is_synced'>) => {
    const newDriver: Driver = { ...createSyncFields(), ...entry };
    updateSnapshot((prev) => ({
      ...prev,
      drivers: [newDriver, ...prev.drivers],
    }));
  };

  const handleToggleDriverActive = (id: string) => {
    updateSnapshot((prev) => ({
      ...prev,
      drivers: prev.drivers.map((driver) =>
        driver.id === id ? { ...driver, is_active: !driver.is_active, is_synced: false } : driver
      ),
    }));
  };

  const handleUpdateDriver = (
    id: string,
    updates: Pick<Driver, 'name' | 'phone' | 'pay_type' | 'rate'>
  ) => {
    updateSnapshot((prev) => ({
      ...prev,
      drivers: prev.drivers.map((driver) =>
        driver.id === id ? { ...driver, ...updates, is_synced: false } : driver
      ),
    }));
  };

  const handleDeleteDriver = (id: string) => {
    updateSnapshot((prev) => {
      // Drivers with shift history stay in the archive so payroll reports
      // and historical rows keep a valid name and wage calculation.
      if (prev.truck_shifts.some((shift) => shift.driver_id === id)) {
        return prev;
      }
      const remaining = prev.drivers.filter((driver) => driver.id !== id);
      const nextDefault =
        prev.truck_default_driver_id === id
          ? remaining.find((driver) => driver.is_active)?.id ?? null
          : prev.truck_default_driver_id;
      return {
        ...prev,
        drivers: remaining,
        truck_default_driver_id: nextDefault,
      };
    });
  };

  const handleAddShift = (entry: Omit<TruckShift, 'id' | 'created_at' | 'is_synced'>) => {
    const newShift: TruckShift = { ...createSyncFields(), ...entry };
    updateSnapshot((prev) => ({
      ...prev,
      truck_shifts: [newShift, ...prev.truck_shifts],
    }));
  };

  const handleUpdateShift = (
    id: string,
    updates: Partial<Omit<TruckShift, 'id' | 'created_at' | 'is_synced'>>
  ) => {
    updateSnapshot((prev) => ({
      ...prev,
      truck_shifts: prev.truck_shifts.map((shift) =>
        shift.id === id ? { ...shift, ...updates, is_synced: false } : shift
      ),
    }));
  };

  const handleSetDefaultDriver = (driverId: string) => {
    updateSnapshot((prev) => ({
      ...prev,
      truck_default_driver_id: driverId,
    }));
  };

  const handleDeleteShift = (id: string) => {
    updateSnapshot((prev) => ({
      ...prev,
      truck_shifts: prev.truck_shifts.filter((shift) => shift.id !== id),
    }));
  };

  const handleAddFuelLog = (entry: Omit<FuelLog, 'id' | 'created_at' | 'is_synced'>) => {
    const newFuel: FuelLog = { ...createSyncFields(), ...entry };
    updateSnapshot((prev) => ({
      ...prev,
      fuel_logs: [newFuel, ...prev.fuel_logs],
    }));
  };

  const handleDeleteFuelLog = (id: string) => {
    updateSnapshot((prev) => ({
      ...prev,
      fuel_logs: prev.fuel_logs.filter((log) => log.id !== id),
    }));
  };

  const handleAddOilChange = (entry: Omit<OilChange, 'id' | 'created_at' | 'is_synced'>) => {
    const newOil: OilChange = { ...createSyncFields(), ...entry };
    updateSnapshot((prev) => ({
      ...prev,
      oil_changes: [newOil, ...prev.oil_changes],
    }));
  };

  const handleDeleteOilChange = (id: string) => {
    updateSnapshot((prev) => ({
      ...prev,
      oil_changes: prev.oil_changes.filter((log) => log.id !== id),
    }));
  };

  const handleRestoreSnapshot = (restored: FleetDatabaseSnapshot) => {
    persistSnapshot(restored);
    setSnapshot(restored);
  };

  return (
    <div className="min-h-screen">
      <header className="app-header no-print">
        <div className="app-header__hazard" />
        <div className="app-header__inner">
          <div className="brand">
            <span className="brand__mark" aria-hidden="true">
              <Construction size={21} strokeWidth={2.4} />
            </span>
            <div className="brand__text">
              <span className="brand__name" dir="ltr">Segelly</span>
              <span className="brand__sub">سِجلّي · تشغيل الونش والربع نقل</span>
            </div>
          </div>

          <nav className="desktop-nav" aria-label="التنقل الرئيسي">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-tab={item.id}
                  onClick={() => {
                    tapFeedback();
                    setActiveTab(item.id);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className="desktop-nav__item"
                >
                  <Icon size={16} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="header-tools">
            <span className="header-status" title="كل البيانات محفوظة على هذا الجهاز فقط">
              <span className="header-status__dot" aria-hidden="true" />
              <HardDrive size={13} aria-hidden="true" />
              <span>حفظ محلي</span>
            </span>
            <button
              type="button"
              onClick={() => {
                tapFeedback();
                setDataSettingsOpen(true);
              }}
              className={`header-cloud ${cloudBackup.user ? 'header-cloud--linked' : ''}`}
              aria-label="فتح النسخ الاحتياطي والبيانات"
              title="النسخ الاحتياطي والبيانات"
            >
              <Cloud size={18} aria-hidden="true" />
              {cloudBackup.user && <span className="header-cloud__dot" aria-hidden="true" />}
            </button>
            <PWAInstallButton />
          </div>
        </div>
      </header>

      <main className="app-main">
        <div className="app-stack">
          <OfflineIndicator />

          {autoLogMessage && (
            <div className="auto-log-banner no-print" role="status">
              <CheckCircle2 aria-hidden="true" />
              <span>{autoLogMessage}</span>
              <button
                type="button"
                onClick={() => setAutoLogMessage(null)}
                className="auto-log-banner__close"
                aria-label="إغلاق إشعار التسجيل التلقائي"
              >
                ×
              </button>
            </div>
          )}

          <section className="today-strip no-print" aria-label="ملخص اليوم">
            <div className="today-strip__head">
              <div className="today-strip__title">
                <CalendarDays size={14} aria-hidden="true" />
                <span>لوحة اليوم</span>
              </div>
              <div className="flex items-center gap-2">
                {snapshot.active_crane_timer && (
                  <span className="today-strip__live">
                    <span className="live-dot" aria-hidden="true" />
                    الونش يعمل
                  </span>
                )}
                <span className="today-strip__date">{formatArabicDate(today)}</span>
              </div>
            </div>
            <div className="today-strip__grid">
              <div className="today-metric">
                <span className="today-metric__label">ساعات الونش</span>
                <span className="today-metric__value">
                  {formatNumber(todayCraneHours)}
                  <span className="today-metric__unit">س</span>
                </span>
              </div>
              <div className="today-metric">
                <span className="today-metric__label">تشغيل الربع نقل</span>
                <span className="today-metric__value">
                  {formatNumber(todayTruckHours)}
                  <span className="today-metric__unit">س</span>
                </span>
              </div>
              <div className="today-metric">
                <span className="today-metric__label">السائقون</span>
                <span className="today-metric__value">
                  {formatNumber(activeDriversCount)}
                  <span className="today-metric__unit">سائق</span>
                </span>
              </div>
              <div className="today-metric today-metric--extra">
                <span className="today-metric__label">ساعات السهرات</span>
                <span className="today-metric__value">
                  {formatNumber(todayEveningHours)}
                  <span className="today-metric__unit">س</span>
                </span>
              </div>
            </div>
          </section>

          {activeTab !== 'oil' && (
            <MaintenanceBanner
              maintenance={maintenance}
              onGoToOil={() => setActiveTab('oil')}
            />
          )}

          <div key={activeTab} className="tab-stage">
            {activeTab === 'crane' && (
              <CraneView
                logs={snapshot.crane_logs}
                activeTimer={snapshot.active_crane_timer}
                onStartTimer={handleStartTimer}
                onUpdateTimerNotes={handleUpdateTimerNotes}
                onStopAndSaveTimer={handleStopAndSaveTimer}
                onCancelTimer={handleCancelTimer}
                onAddLog={handleAddCraneLog}
                onDeleteLog={handleDeleteCraneLog}
              />
            )}

          {activeTab === 'truck' && (
            <TruckDriversView
              drivers={snapshot.drivers}
              shifts={snapshot.truck_shifts}
              defaultDriverId={snapshot.truck_default_driver_id ?? null}
              onAddDriver={handleAddDriver}
              onToggleDriverActive={handleToggleDriverActive}
              onUpdateDriver={handleUpdateDriver}
              onDeleteDriver={handleDeleteDriver}
              onSetDefaultDriver={handleSetDefaultDriver}
              onAddShift={handleAddShift}
              onUpdateShift={handleUpdateShift}
              onDeleteShift={handleDeleteShift}
            />
          )}

          {activeTab === 'fuel' && (
            <FuelView
              logs={snapshot.fuel_logs}
              onAddLog={handleAddFuelLog}
              onDeleteLog={handleDeleteFuelLog}
            />
          )}

          {activeTab === 'oil' && (
            <OilView
              logs={snapshot.oil_changes}
              maintenance={maintenance}
              onAddLog={handleAddOilChange}
              onDeleteLog={handleDeleteOilChange}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView snapshot={snapshot} />
          )}
          </div>
        </div>
      </main>

      <DataSettingsSheet
        open={dataSettingsOpen}
        onClose={() => setDataSettingsOpen(false)}
        snapshot={snapshot}
        cloudBackup={cloudBackup}
        onRestoreSnapshot={handleRestoreSnapshot}
      />

      <nav className="mobile-nav no-print" aria-label="التنقل السفلي">
        <div className="mobile-nav__hazard" />
        <div className="mobile-nav__grid">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const showOilAlert = item.id === 'oil' && maintenance.isAlert;
            return (
              <button
                key={item.id}
                type="button"
                data-tab={item.id}
                onClick={() => {
                  tapFeedback();
                  setActiveTab(item.id);
                }}
                aria-current={isActive ? 'page' : undefined}
                className="mobile-nav__item"
              >
                <span className="mobile-nav__icon">
                  <Icon aria-hidden="true" />
                  {showOilAlert && (
                    <>
                      <span className="mobile-nav__alert" aria-hidden="true" />
                      <span className="sr-only">يوجد تنبيه صيانة</span>
                    </>
                  )}
                </span>
                <span className="mobile-nav__label">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
