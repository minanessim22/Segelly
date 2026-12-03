import React from 'react';
import { AlertTriangle, Wrench } from 'lucide-react';
import { formatNumber, type MaintenanceStatus } from '../utils/calculations';

interface MaintenanceBannerProps {
  maintenance: MaintenanceStatus;
  onGoToOil: () => void;
}

export const MaintenanceBanner: React.FC<MaintenanceBannerProps> = ({
  maintenance,
  onGoToOil,
}) => {
  if (!maintenance.isAlert || maintenance.remainingKm === null || !maintenance.latestOilChange) {
    return null;
  }

  const isOverdue = maintenance.status === 'overdue';

  return (
    <div
      role="alert"
      data-testid="maintenance-alert-banner"
      className={`no-print mb-5 rounded-xl border p-4 ${
        isOverdue
          ? 'border-red-300 bg-red-50 text-red-950'
          : 'border-amber-300 bg-amber-50 text-amber-950'
      }`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div
            className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
              isOverdue ? 'bg-red-600 text-white' : 'bg-amber-500 text-slate-950'
            }`}
          >
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold sm:text-base">
              {isOverdue
                ? 'تنبيه عاجل: تم تجاوز موعد تغيير الزيت للسيارة!'
                : 'تنبيه صيانة: اقترب موعد تغيير الزيت للسيارة'}
            </h2>
            <p className="text-xs leading-relaxed sm:text-sm">
              {isOverdue ? (
                <>
                  تجاوز العداد الموعد المحدد بمقدار{' '}
                  <strong className="font-bold">
                    <span className="font-mono tabular-nums">
                      {formatNumber(Math.abs(maintenance.remainingKm))}
                    </span>{' '}
                    كم
                  </strong>
                </>
              ) : (
                <>
                  المتبقي على تغيير الزيت:{' '}
                  <strong className="font-bold">
                    <span className="font-mono tabular-nums">
                      {formatNumber(maintenance.remainingKm)}
                    </span>{' '}
                    كم
                  </strong>{' '}
                  فقط
                </>
              )}
              {' · '}
              العداد الحالي:{' '}
              <span className="font-semibold">
                <span className="font-mono tabular-nums">
                  {formatNumber(maintenance.latestOdometer ?? 0)}
                </span>{' '}
                كم
              </span>
              {' · '}
              المستحق عند:{' '}
              <span className="font-semibold">
                <span className="font-mono tabular-nums">
                  {formatNumber(maintenance.latestOilChange.next_due_km)}
                </span>{' '}
                كم
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onGoToOil}
          className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition-colors whitespace-nowrap ${
            isOverdue
              ? 'bg-red-700 text-white hover:bg-red-800'
              : 'bg-slate-900 text-amber-400 hover:bg-slate-800'
          }`}
        >
          <Wrench className="h-4 w-4" aria-hidden="true" />
          <span>تسجيل غيار الزيت</span>
        </button>
      </div>
    </div>
  );
};
