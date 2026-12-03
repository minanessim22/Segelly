import React, { useState } from 'react';
import { Fuel, Plus, Trash2 } from 'lucide-react';
import type { FuelLog } from '../types/fleet';
import { calculateFuelEfficiency, formatCurrencyEGP, formatNumber } from '../utils/calculations';
import { formatArabicDate, getLocalDateString } from '../utils/time';

interface FuelViewProps {
  logs: FuelLog[];
  onAddLog: (entry: Omit<FuelLog, 'id' | 'created_at' | 'is_synced'>) => void;
  onDeleteLog: (id: string) => void;
}

export const FuelView: React.FC<FuelViewProps> = ({ logs, onAddLog, onDeleteLog }) => {
  const maxOdometer = logs.reduce((max, l) => (l.odometer > max ? l.odometer : max), 0);

  const [date, setDate] = useState<string>(() => getLocalDateString());
  const [liters, setLiters] = useState<string>('45');
  const [cost, setCost] = useState<string>('608');
  const [odometer, setOdometer] = useState<string>(() => (maxOdometer > 0 ? String(maxOdometer + 250) : '145000'));
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [feedback, setFeedback] = useState<string>('');

  const { byId: efficiencyById, averageKmPerLiter } = calculateFuelEfficiency(logs);

  const totalLiters = logs.reduce((s, l) => s + l.liters, 0);
  const totalCost = logs.reduce((s, l) => s + l.cost, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedLiters = Number(liters);
    const parsedCost = Number(cost);
    const parsedOdo = Number(odometer);

    if (!Number.isFinite(parsedLiters) || parsedLiters <= 0) {
      setError('أدخل كمية السولار باللتر بشكل صحيح.');
      return;
    }
    if (!Number.isFinite(parsedCost) || parsedCost < 0) {
      setError('أدخل التكلفة الإجمالية بشكل صحيح.');
      return;
    }
    if (!Number.isFinite(parsedOdo) || parsedOdo <= 0) {
      setError('أدخل قراءة العداد الحالية بالكيلومتر.');
      return;
    }

    onAddLog({
      date,
      liters: Math.round(parsedLiters * 100) / 100,
      cost: Math.round(parsedCost * 100) / 100,
      odometer: Math.round(parsedOdo),
      notes: notes.trim(),
    });
    setNotes('');
    setOdometer(String(Math.round(parsedOdo) + 250));
    setError('');
    setFeedback('تم تسجيل عملية تفويل السولار وحساب معدل الاستهلاك');
    window.setTimeout(() => setFeedback(''), 3000);
  };

  const sortedLogs = [...logs].sort(
    (a, b) => b.odometer - a.odometer || b.date.localeCompare(a.date)
  );

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <span className="block text-xs font-medium text-slate-500">إجمالي السولار</span>
          <strong className="mt-1 block text-xl font-bold text-slate-900">
            <span className="font-mono tabular-nums">{formatNumber(totalLiters)}</span> لتر
          </strong>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <span className="block text-xs font-medium text-slate-500">إجمالي التكلفة</span>
          <strong className="mt-1 block text-xl font-bold text-slate-900 tabular-nums">
            {formatCurrencyEGP(totalCost)}
          </strong>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <span className="block text-xs font-medium text-slate-500">متوسط الكفاءة</span>
          <strong className="mt-1 block text-xl font-bold text-amber-700">
            {averageKmPerLiter !== null ? (
              <>
                <span className="font-mono tabular-nums">{formatNumber(averageKmPerLiter)}</span> كم/لتر
              </>
            ) : '—'}
          </strong>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <span className="block text-xs font-medium text-slate-500">أحدث قراءة عداد</span>
          <strong className="mt-1 block text-xl font-bold text-slate-900">
            {maxOdometer > 0 ? (
              <>
                <span className="font-mono tabular-nums">{formatNumber(maxOdometer)}</span> كم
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
              <h1 className="text-xl font-bold text-slate-900">تسجيل سولار</h1>
              <p className="mt-0.5 text-sm text-slate-500">
                حساب تلقائي لمعدل الاستهلاك (كم/لتر) بين القراءات
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Fuel className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="fuel-date" className="mb-1.5 block text-sm font-semibold text-slate-700">
                التاريخ
              </label>
              <input
                id="fuel-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="fuel-liters" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  الكمية (لتر)
                </label>
                <input
                  id="fuel-liters"
                  type="number"
                  step="0.1"
                  min="1"
                  value={liters}
                  onChange={(e) => setLiters(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-lg font-bold text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>

              <div>
                <label htmlFor="fuel-cost" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  التكلفة (ج.م)
                </label>
                <input
                  id="fuel-cost"
                  type="number"
                  step="1"
                  min="0"
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 font-mono text-lg font-bold text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="fuel-odometer" className="block text-sm font-semibold text-slate-700">
                  قراءة العداد الحالية (كم)
                </label>
                {maxOdometer > 0 && (
                  <span className="text-xs text-slate-500 tabular-nums">
                    السابق: {formatNumber(maxOdometer)} كم
                  </span>
                )}
              </div>
              <input
                id="fuel-odometer"
                type="number"
                step="1"
                min="1"
                value={odometer}
                onChange={(e) => setOdometer(e.target.value)}
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 font-mono text-lg font-bold text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
            </div>

            <div>
              <label htmlFor="fuel-notes" className="mb-1.5 block text-sm font-semibold text-slate-700">
                ملاحظات (المحطة / المركبة)
              </label>
              <input
                id="fuel-notes"
                type="text"
                placeholder="مثال: تفويل تانك كامل"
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
              <span>حفظ سجل السولار</span>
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

        {/* Fuel Logs List */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">سجل السولار وكفاءة الاستهلاك</h2>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {sortedLogs.length} تفويلة
            </span>
          </div>

          {sortedLogs.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
              لا توجد سجلات وقود بعد.
            </p>
          ) : (
            <ul data-testid="fuel-logs-list" className="divide-y divide-slate-100">
              {sortedLogs.map((log) => {
                const eff = efficiencyById[log.id];
                return (
                  <li key={log.id} className="flex items-start justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 text-sm font-bold text-slate-900 tabular-nums">
                        <span>{formatNumber(log.liters)} لتر</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span>{formatCurrencyEGP(log.cost)}</span>
                        <span className="text-slate-300" aria-hidden="true">·</span>
                        <span className="text-slate-700"><span className="font-mono tabular-nums">{formatNumber(log.odometer)}</span> كم</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        <span>{formatArabicDate(log.date)}</span>
                        {eff && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-emerald-800 tabular-nums">
                              استهلاك {formatNumber(eff.kmPerLiter)} كم/لتر (+{formatNumber(eff.kmDriven)} كم)
                            </span>
                          </>
                        )}
                      </div>
                      {log.notes && <p className="text-xs text-slate-600">{log.notes}</p>}
                    </div>

                    <button
                      type="button"
                      onClick={() => onDeleteLog(log.id)}
                      aria-label={`حذف سجل الوقود بتاريخ ${log.date} (${log.odometer} كم)`}
                      className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
