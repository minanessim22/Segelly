import React, { useState } from 'react';
import { Check, Plus, Trash2, Wrench } from 'lucide-react';
import type { OilChange } from '../types/fleet';
import { formatCurrencyEGP, formatNumber, type MaintenanceStatus } from '../utils/calculations';
import { formatArabicDate, getLocalDateString } from '../utils/time';

interface OilViewProps {
  logs: OilChange[];
  maintenance: MaintenanceStatus;
  onAddLog: (entry: Omit<OilChange, 'id' | 'created_at' | 'is_synced'>) => void;
  onDeleteLog: (id: string) => void;
}

const OIL_PRESETS = ['زيت 5,000 كم (15W-40)', 'زيت 10,000 كم (10W-40)', 'زيت 15,000 كم'];

export const OilView: React.FC<OilViewProps> = ({
  logs,
  maintenance,
  onAddLog,
  onDeleteLog,
}) => {
  const initialOdo = maintenance.latestOdometer ?? 145000;

  const [date, setDate] = useState<string>(() => getLocalDateString());
  const [oilType, setOilType] = useState<string>('زيت 5,000 كم (15W-40)');
  const [filterChanged, setFilterChanged] = useState<boolean>(true);
  const [currentKm, setCurrentKm] = useState<string>(() => String(initialOdo));
  const [nextDueKm, setNextDueKm] = useState<string>(() => String(initialOdo + 5000));
  const [cost, setCost] = useState<string>('1350');
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [feedback, setFeedback] = useState<string>('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedCurrent = Number(currentKm);
    const parsedNext = Number(nextDueKm);
    const parsedCost = Number(cost);

    if (!oilType.trim()) {
      setError('أدخل نوع الزيت المستخدم.');
      return;
    }
    if (!Number.isFinite(parsedCurrent) || parsedCurrent <= 0) {
      setError('أدخل قراءة العداد الحالية بشكل صحيح.');
      return;
    }
    if (!Number.isFinite(parsedNext) || parsedNext <= parsedCurrent) {
      setError('يجب أن يكون عداد التغيير القادم أكبر من العداد الحالي.');
      return;
    }
    if (!Number.isFinite(parsedCost) || parsedCost < 0) {
      setError('أدخل تكلفة الصيانة بشكل صحيح.');
      return;
    }

    onAddLog({
      date,
      oil_type: oilType.trim(),
      filter_changed: filterChanged,
      current_km: Math.round(parsedCurrent),
      next_due_km: Math.round(parsedNext),
      cost: Math.round(parsedCost),
      notes: notes.trim(),
    });
    setNotes('');
    setError('');
    setFeedback('تم تسجيل تغيير الزيت وتحديث موعد الصيانة القادم');
    window.setTimeout(() => setFeedback(''), 3000);
  };

  const applyInterval = (kmDelta: number) => {
    const base = Number(currentKm);
    if (Number.isFinite(base) && base > 0) {
      setNextDueKm(String(Math.round(base + kmDelta)));
    }
  };

  const sortedLogs = [...logs].sort(
    (a, b) => b.current_km - a.current_km || b.date.localeCompare(a.date)
  );

  const statusLabel =
    maintenance.status === 'overdue'
      ? 'متجاوز للموعد'
      : maintenance.status === 'due_soon'
        ? 'اقترب الموعد (≤ 300 كم)'
        : maintenance.status === 'ok'
          ? 'حالة الزيت جيدة'
          : 'لم يُسجل غيار زيت بعد';

  return (
    <div className="space-y-6">
      {/* Status Overview Strip */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-slate-200 bg-slate-900 p-5 text-white sm:grid-cols-4">
        <div>
          <span className="block text-xs font-medium text-slate-400">حالة الصيانة</span>
          <strong
            className={`mt-1 block text-base font-bold ${
              maintenance.status === 'overdue'
                ? 'text-red-400'
                : maintenance.status === 'due_soon'
                  ? 'text-amber-400'
                  : 'text-emerald-400'
            }`}
          >
            {statusLabel}
          </strong>
        </div>
        <div>
          <span className="block text-xs font-medium text-slate-400">أحدث قراءة عداد</span>
          <strong className="mt-1 block text-lg font-bold">
            {maintenance.latestOdometer !== null ? (
              <>
                <span className="font-mono tabular-nums">{formatNumber(maintenance.latestOdometer)}</span> كم
              </>
            ) : '—'}
          </strong>
        </div>
        <div>
          <span className="block text-xs font-medium text-slate-400">التغيير القادم عند</span>
          <strong className="mt-1 block text-lg font-bold">
            {maintenance.latestOilChange ? (
              <>
                <span className="font-mono tabular-nums">{formatNumber(maintenance.latestOilChange.next_due_km)}</span> كم
              </>
            ) : '—'}
          </strong>
        </div>
        <div>
          <span className="block text-xs font-medium text-slate-400">المسافة المتبقية</span>
          <strong className="mt-1 block text-lg font-bold text-amber-400">
            {maintenance.remainingKm !== null ? (
              <>
                <span className="font-mono tabular-nums">{formatNumber(maintenance.remainingKm)}</span> كم
              </>
            ) : '—'}
          </strong>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Form */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-slate-900">تسجيل تغيير زيت</h1>
              <p className="mt-0.5 text-sm text-slate-500">
                تنبيه تلقائي عند تبقي 300 كم أو أقل
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Wrench className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="oil-date" className="mb-1.5 block text-sm font-semibold text-slate-700">
                التاريخ
              </label>
              <input
                id="oil-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
            </div>

            <div>
              <label htmlFor="oil-type" className="mb-1.5 block text-sm font-semibold text-slate-700">
                نوع الزيت
              </label>
              <input
                id="oil-type"
                type="text"
                value={oilType}
                onChange={(e) => setOilType(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {OIL_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setOilType(preset);
                      if (preset.includes('10,000')) applyInterval(10000);
                      else if (preset.includes('15,000')) applyInterval(15000);
                      else applyInterval(5000);
                    }}
                    className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                      oilType === preset
                        ? 'border-slate-900 bg-slate-900 text-amber-400'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="oil-current-km" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  العداد الحالي (كم)
                </label>
                <input
                  id="oil-current-km"
                  type="number"
                  step="1"
                  min="1"
                  value={currentKm}
                  onChange={(e) => setCurrentKm(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-base font-bold text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>

              <div>
                <label htmlFor="oil-next-km" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  التغيير القادم (كم)
                </label>
                <input
                  id="oil-next-km"
                  type="number"
                  step="1"
                  min="1"
                  value={nextDueKm}
                  onChange={(e) => setNextDueKm(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-base font-bold text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500">ضبط الموعد القادم:</span>
              <button
                type="button"
                onClick={() => applyInterval(5000)}
                className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                + 5,000 كم
              </button>
              <button
                type="button"
                onClick={() => applyInterval(10000)}
                className="min-h-[36px] rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 hover:bg-slate-100"
              >
                + 10,000 كم
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 items-end">
              <div>
                <label htmlFor="oil-cost" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  التكلفة (ج.م)
                </label>
                <input
                  id="oil-cost"
                  type="number"
                  step="1"
                  min="0"
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-base font-bold text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={filterChanged}
                onClick={() => setFilterChanged((v) => !v)}
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-3 text-sm font-bold transition-colors ${
                  filterChanged
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-slate-300 bg-slate-50 text-slate-700'
                }`}
              >
                <Check className={`h-4 w-4 ${filterChanged ? 'opacity-100' : 'opacity-25'}`} aria-hidden="true" />
                <span>تغيير الفلتر: {filterChanged ? 'نعم' : 'لا'}</span>
              </button>
            </div>

            <div>
              <label htmlFor="oil-notes" className="mb-1.5 block text-sm font-semibold text-slate-700">
                ملاحظات الصيانة
              </label>
              <input
                id="oil-notes"
                type="text"
                placeholder="مثال: فلتر زيت + فلتر جاز"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-base font-bold text-amber-400 transition-colors hover:bg-slate-800"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span>حفظ سجل تغيير الزيت</span>
            </button>

            {error && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
                {error}
              </p>
            )}
            {feedback && (
              <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
                {feedback}
              </p>
            )}
          </form>
        </section>

        {/* Oil History */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">سجل تغييرات الزيت</h2>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {sortedLogs.length} سجل
            </span>
          </div>

          {sortedLogs.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
              لا توجد سجلات صيانة مسجلة بعد.
            </p>
          ) : (
            <ul data-testid="oil-logs-list" className="divide-y divide-slate-100">
              {sortedLogs.map((log) => (
                <li key={log.id} className="flex items-start justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 text-sm font-bold text-slate-900">
                      <span>{log.oil_type}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatCurrencyEGP(log.cost)}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 tabular-nums">
                      <span>{formatArabicDate(log.date)}</span>
                      <span aria-hidden="true">·</span>
                      <span>عند {formatNumber(log.current_km)} كم ← القادم {formatNumber(log.next_due_km)} كم</span>
                      <span aria-hidden="true">·</span>
                      <span>{log.filter_changed ? 'تم تغيير الفلتر' : 'بدون تغيير فلتر'}</span>
                    </div>
                    {log.notes && <p className="text-xs text-slate-600">{log.notes}</p>}
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteLog(log.id)}
                    aria-label={`حذف سجل الزيت بتاريخ ${log.date}`}
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
