import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Construction, Fuel, Truck, Wrench } from 'lucide-react';
import { CraneView } from './components/CraneView';
import { FuelView } from './components/FuelView';
import { MaintenanceBanner } from './components/MaintenanceBanner';
import { OilView } from './components/OilView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ReportsView } from './components/ReportsView';
import { TruckDriversView } from './components/TruckDriversView';
import { createSeedDatabase } from './db/seed';
import {
  createSyncFields,
  getSyncWebhookUrl,
  loadSnapshotAsync,
  persistSnapshot,
  readSnapshotSync,
  syncWithRemoteEndpoint,
} from './db/storage';
import type {
  AppTab,
  CraneLog,
  Driver,
  FleetDatabaseSnapshot,
  FuelLog,
  OilChange,
  TruckShift,
} from './types/fleet';
import { getMaintenanceStatus } from './utils/calculations';
import {
  calculateElapsedDurationHours,
  formatTimestamp12Arabic,
} from './utils/time';

const NAV_ITEMS: { id: AppTab; label: string; icon: typeof Construction }[] = [
  { id: 'crane', label: 'الونش', icon: Construction },
  { id: 'truck', label: 'الربع نقل', icon: Truck },
  { id: 'fuel', label: 'السولار', icon: Fuel },
  { id: 'oil', label: 'الصيانة', icon: Wrench },
  { id: 'reports', label: 'التقارير', icon: BarChart3 },
];

export default function App() {
  const [snapshot, setSnapshot] = useState<FleetDatabaseSnapshot>(() => readSnapshotSync());
  const [activeTab, setActiveTab] = useState<AppTab>('crane');

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab]);

  // Hydrate from IndexedDB on mount so IDB and localStorage stay synchronized
  useEffect(() => {
    let mounted = true;
    void loadSnapshotAsync().then((idbSnap) => {
      if (mounted) {
        setSnapshot(idbSnap);
      }
    });
    return () => {
      mounted = false;
    };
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

  // Automatic background sync when connection returns (if remote URL configured)
  useEffect(() => {
    const runAutoSync = () => {
      const url = getSyncWebhookUrl();
      if (!url || !navigator.onLine) return;
      void syncWithRemoteEndpoint(snapshot, url).then((res) => {
        if (res.synced) {
          setSnapshot(res.updatedSnapshot);
        }
      });
    };

    window.addEventListener('online', runAutoSync);
    return () => window.removeEventListener('online', runAutoSync);
  }, [snapshot]);

  const maintenance = useMemo(
    () => getMaintenanceStatus(snapshot.fuel_logs, snapshot.oil_changes),
    [snapshot.fuel_logs, snapshot.oil_changes]
  );

  // Crane handlers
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
      crane_logs: prev.crane_logs.filter((l) => l.id !== id),
    }));
  };

  // Driver & Truck Shift handlers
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
      drivers: prev.drivers.map((d) =>
        d.id === id ? { ...d, is_active: !d.is_active, is_synced: false } : d
      ),
    }));
  };

  const handleAddShift = (entry: Omit<TruckShift, 'id' | 'created_at' | 'is_synced'>) => {
    const newShift: TruckShift = { ...createSyncFields(), ...entry };
    updateSnapshot((prev) => ({
      ...prev,
      truck_shifts: [newShift, ...prev.truck_shifts],
    }));
  };

  const handleDeleteShift = (id: string) => {
    updateSnapshot((prev) => ({
      ...prev,
      truck_shifts: prev.truck_shifts.filter((s) => s.id !== id),
    }));
  };

  // Fuel handlers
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
      fuel_logs: prev.fuel_logs.filter((f) => f.id !== id),
    }));
  };

  // Oil Change handlers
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
      oil_changes: prev.oil_changes.filter((o) => o.id !== id),
    }));
  };

  // Sync & Reset handlers
  const handleTriggerSync = async (url: string) => {
    if (!url.trim()) {
      return {
        ok: false,
        message: 'أدخل رابط الخادم السحابي أولاً لتفعيل المزامنة.',
      };
    }
    if (!navigator.onLine) {
      return {
        ok: false,
        message: 'الجهاز غير متصل بالإنترنت حالياً — تم حفظ الرابط للمزامنة التلقائية لاحقاً.',
      };
    }
    const res = await syncWithRemoteEndpoint(snapshot, url.trim());
    if (res.synced) {
      setSnapshot(res.updatedSnapshot);
      return { ok: true, message: 'تمت مزامنة جميع السجلات مع السحابة بنجاح.' };
    }
    return {
      ok: false,
      message: `تعذرت المزامنة (${res.error ?? 'خطأ اتصال'}) — السجلات محفوظة محلياً بأمان.`,
    };
  };

  const handleResetSeed = () => {
    const fresh = createSeedDatabase();
    persistSnapshot(fresh);
    setSnapshot(fresh);
  };

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#111827]">
      {/* Desktop Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="no-print sticky top-0 z-30 border-b border-slate-800 bg-slate-900 text-white">
        <div className="mx-auto flex h-[52px] max-w-7xl items-center justify-between gap-4 px-4 lg:h-16 lg:gap-8 lg:px-8">
          {/* Zone 1: Single text element wordmark */}
          <span className="text-base font-bold tracking-tight text-amber-400 whitespace-nowrap shrink-0 lg:text-lg">
            مدار المعدات
          </span>

          {/* Zone 2: Concise single-line navigation links on desktop */}
          <nav aria-label="التنقل الرئيسي" className="hidden lg:flex items-center gap-6">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[40px] border-b-2 px-1 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-amber-400 text-amber-400'
                      : 'border-transparent text-slate-300 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setActiveTab('reports')}
              className="hidden lg:inline-flex min-h-[40px] items-center rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-400 whitespace-nowrap shrink-0"
            >
              تقرير واتساب
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-5 pb-24 sm:px-6 lg:px-8 lg:py-7 lg:pb-12">
        <MaintenanceBanner
          maintenance={maintenance}
          onGoToOil={() => setActiveTab('oil')}
        />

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
            onAddDriver={handleAddDriver}
            onToggleDriverActive={handleToggleDriverActive}
            onAddShift={handleAddShift}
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
          <ReportsView
            snapshot={snapshot}
            onTriggerSync={handleTriggerSync}
            onResetSeed={handleResetSeed}
          />
        )}
      </main>

      {/* Mobile Bottom Thumb Navigation Bar */}
      <nav
        aria-label="التنقل السفلي"
        className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe lg:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const showOilAlertBadge = item.id === 'oil' && maintenance.isAlert;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex h-full min-h-[44px] flex-col items-center justify-center gap-1 px-1 transition-colors ${
                  isActive ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-lg transition-colors ${
                    isActive ? 'bg-amber-400 text-slate-950' : ''
                  }`}
                >
                  <Icon className="h-[20px] w-[20px]" aria-hidden="true" />
                </span>
                <span className="text-[11px] font-bold leading-none whitespace-nowrap">
                  {item.label}
                </span>
                {showOilAlertBadge && (
                  <span className="sr-only">يوجد تنبيه صيانة</span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
}
