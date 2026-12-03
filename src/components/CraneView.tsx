import React, { useEffect, useState } from 'react';
import { Clock, Play, Square, Trash2, RotateCcw, Plus } from 'lucide-react';
import type { ActiveCraneTimer, CraneInputMode, CraneLog } from '../types/fleet';
import {
  calculateElapsedDurationHours,
  calculateRangeDurationHours,
  dateToTime12,
  formatArabicDate,
  formatDurationHMS,
  formatHoursArabic,
  formatTime12Arabic,
  formatTimestamp12Arabic,
  getLocalDateString,
  toMinutesFromMidnight,
  type Time12Value,
} from '../utils/time';
import { formatNumber } from '../utils/calculations';
import { Time12Picker } from './Time12Picker';

interface CraneViewProps {
  logs: CraneLog[];
  activeTimer: ActiveCraneTimer | null;
  onStartTimer: (date: string, notes: string) => void;
  onUpdateTimerNotes: (notes: string) => void;
  onStopAndSaveTimer: () => void;
  onCancelTimer: () => void;
  onAddLog: (entry: Omit<CraneLog, 'id' | 'created_at' | 'is_synced'>) => void;
  onDeleteLog: (id: string) => void;
}

const DIRECT_PRESETS = [4, 6, 8, 10, 12];

export const CraneView: React.FC<CraneViewProps> = ({
  logs,
  activeTimer,
  onStartTimer,
  onUpdateTimerNotes,
  onStopAndSaveTimer,
  onCancelTimer,
  onAddLog,
  onDeleteLog,
}) => {
  const [mode, setMode] = useState<CraneInputMode>('timer');
  const [date, setDate] = useState<string>(() => getLocalDateString());
  const [notes, setNotes] = useState<string>('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [error, setError] = useState<string>('');
  const [feedback, setFeedback] = useState<string>('');

  // Range mode state (strictly 12-hour)
  const [startTime, setStartTime] = useState<Time12Value>({ hour: 8, minute: 0, period: 'AM' });
  const [endTime, setEndTime] = useState<Time12Value>({ hour: 4, minute: 30, period: 'PM' });

  // Direct mode state
  const [directHours, setDirectHours] = useState<string>('8');

  useEffect(() => {
    if (!activeTimer) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeTimer]);

  const showSuccess = (msg: string) => {
    setError('');
    setFeedback(msg);
    window.setTimeout(() => setFeedback(''), 3000);
  };

  const rangeDuration = calculateRangeDurationHours(startTime, endTime);
  const isOvernightRange =
    rangeDuration > 0 && toMinutesFromMidnight(endTime) < toMinutesFromMidnight(startTime);

  const handleStart = () => {
    setError('');
    onStartTimer(date, notes.trim());
    showSuccess('تم بدء مؤقت الونش وحفظ وقت البدء محلياً');
  };

  const handleStopAndSave = () => {
    if (!activeTimer) return;
    onStopAndSaveTimer();
    setNotes('');
    showSuccess('تم إنهاء الوردية وحفظ ساعات عمل الونش');
  };

  const handleSaveRange = (e: React.FormEvent) => {
    e.preventDefault();
    if (rangeDuration <= 0) {
      setError('يجب أن يختلف وقت الانتهاء عن وقت البدء لحساب المدة.');
      return;
    }
    onAddLog({
      date,
      mode: 'range',
      start_time: formatTime12Arabic(startTime),
      end_time: formatTime12Arabic(endTime),
      duration_hours: rangeDuration,
      notes: notes.trim(),
    });
    setNotes('');
    showSuccess(`تم حفظ ${formatNumber(rangeDuration)} ساعة عمل للونش`);
  };

  const handleSaveDirect = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(directHours);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 24) {
      setError('أدخل عدد ساعات صحيح أكبر من 0 وحتى 24 ساعة.');
      return;
    }
    const rounded = Math.round(parsed * 100) / 100;
    onAddLog({
      date,
      mode: 'direct',
      start_time: null,
      end_time: null,
      duration_hours: rounded,
      notes: notes.trim(),
    });
    setNotes('');
    showSuccess(`تم تسجيل ${formatNumber(rounded)} ساعة عمل للونش`);
  };

  const sortedLogs = [...logs].sort(
    (a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)
  );
  const todayStr = getLocalDateString();
  const todayTotal = sortedLogs
    .filter((l) => l.date === todayStr)
    .reduce((sum, l) => sum + l.duration_hours, 0);

  const elapsedMs = activeTimer ? Math.max(0, nowMs - activeTimer.start_timestamp) : 0;
  const elapsedHoursLive = activeTimer
    ? calculateElapsedDurationHours(activeTimer.start_timestamp, nowMs)
    : 0;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Input Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7">
        <div className="mb-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-slate-900">ساعات عمل الونش</h1>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-500">
              اختر طريقة التسجيل المناسبة · نظام 12 ساعة (ص / م)
            </p>
          </div>
          <div className="shrink-0 text-left">
            <span className="block text-xs font-medium text-slate-500 whitespace-nowrap">إجمالي اليوم</span>
            <span className="text-base sm:text-lg font-bold text-slate-900 whitespace-nowrap">
              <span className="font-mono tabular-nums">
                {formatNumber(Math.round(todayTotal * 100) / 100)}
              </span>{' '}
              ساعة
            </span>
          </div>
        </div>

        {/* 3 Seamless Mode Switcher Tabs */}
        <div
          role="tablist"
          aria-label="طرق تسجيل ساعات الونش"
          className="mb-5 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'timer'}
            onClick={() => {
              setMode('timer');
              setError('');
            }}
            className={`min-h-[44px] rounded-lg px-2 py-2 text-xs font-bold transition-colors sm:text-sm whitespace-nowrap ${
              mode === 'timer'
                ? 'bg-slate-900 text-amber-400 shadow-sm'
                : 'text-slate-700 hover:bg-white/70'
            }`}
          >
            مؤقت مباشر
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'range'}
            onClick={() => {
              setMode('range');
              setError('');
            }}
            className={`min-h-[44px] rounded-lg px-2 py-2 text-xs font-bold transition-colors sm:text-sm whitespace-nowrap ${
              mode === 'range'
                ? 'bg-slate-900 text-amber-400 shadow-sm'
                : 'text-slate-700 hover:bg-white/70'
            }`}
          >
            من ساعة لكام
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'direct'}
            onClick={() => {
              setMode('direct');
              setError('');
            }}
            className={`min-h-[44px] rounded-lg px-2 py-2 text-xs font-bold transition-colors sm:text-sm whitespace-nowrap ${
              mode === 'direct'
                ? 'bg-slate-900 text-amber-400 shadow-sm'
                : 'text-slate-700 hover:bg-white/70'
            }`}
          >
            إدخال مباشر
          </button>
        </div>

        {/* Shared Date & Notes when not running active timer (or bound to active timer) */}
        <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="crane-date" className="mb-1.5 block text-sm font-semibold text-slate-700">
              التاريخ
            </label>
            <input
              id="crane-date"
              type="date"
              value={activeTimer && mode === 'timer' ? activeTimer.date : date}
              disabled={Boolean(activeTimer && mode === 'timer')}
              onChange={(e) => setDate(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30 disabled:bg-slate-100 disabled:text-slate-500"
            />
          </div>

          <div>
            <label htmlFor="crane-notes" className="mb-1.5 block text-sm font-semibold text-slate-700">
              ملاحظات الموقع / العمل
            </label>
            <input
              id="crane-notes"
              type="text"
              placeholder="مثال: رفع كمرات موقع العبور"
              value={activeTimer && mode === 'timer' ? activeTimer.notes : notes}
              onChange={(e) => {
                if (activeTimer && mode === 'timer') {
                  onUpdateTimerNotes(e.target.value);
                } else {
                  setNotes(e.target.value);
                }
              }}
              className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
            />
          </div>
        </div>

        {/* Mode 1: Live Timer */}
        {mode === 'timer' && (
          <div className="rounded-2xl border border-slate-200 bg-slate-900 p-5 text-white sm:p-6">
            <div className="flex flex-col items-center text-center">
              <span className="text-xs font-medium text-slate-400">
                {activeTimer
                  ? `بدأ الشغل الساعة ${formatTimestamp12Arabic(activeTimer.start_timestamp)} · ${formatArabicDate(activeTimer.date)}`
                  : `جاهز لبدء التسجيل · الوقت الحالي ${formatTime12Arabic(dateToTime12(nowMs))}`}
              </span>

              <div
                data-testid="crane-stopwatch"
                dir="ltr"
                className="my-4 font-mono text-4xl font-bold tracking-wider text-amber-400 tabular-nums sm:text-5xl"
              >
                {formatDurationHMS(elapsedMs)}
              </div>

              {activeTimer && (
                <p className="mb-4 text-sm text-slate-300 tabular-nums">
                  المدة المحتسبة حتى الآن:{' '}
                  <strong className="text-white">{formatNumber(elapsedHoursLive)} ساعة</strong>
                </p>
              )}

              {!activeTimer ? (
                <button
                  type="button"
                  onClick={handleStart}
                  className="inline-flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-xl bg-amber-500 px-6 py-3.5 text-base font-bold text-slate-950 transition-colors hover:bg-amber-400 active:scale-[0.99]"
                >
                  <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                  <span>بدء الشغل</span>
                </button>
              ) : (
                <div className="flex w-full flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={handleStopAndSave}
                    className="inline-flex min-h-[54px] flex-1 items-center justify-center gap-2.5 rounded-xl bg-emerald-500 px-6 py-3.5 text-base font-bold text-slate-950 transition-colors hover:bg-emerald-400 active:scale-[0.99]"
                  >
                    <Square className="h-5 w-5 fill-current" aria-hidden="true" />
                    <span>إنهاء وحفظ</span>
                  </button>
                  <button
                    type="button"
                    onClick={onCancelTimer}
                    className="inline-flex min-h-[54px] items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-700"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>إلغاء</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Mode 2: 12-Hour Range (من ساعة لكام) */}
        {mode === 'range' && (
          <form onSubmit={handleSaveRange} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Time12Picker
                idPrefix="crane-start"
                label="وقت البدء"
                value={startTime}
                onChange={setStartTime}
              />
              <Time12Picker
                idPrefix="crane-end"
                label="وقت الانتهاء"
                value={endTime}
                onChange={setEndTime}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div className="flex items-center gap-2 text-sm text-slate-700">
                <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
                <span>صافي ساعات التشغيل:</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <strong data-testid="range-duration-preview" className="text-base font-bold text-slate-900 tabular-nums">
                  {rangeDuration > 0 ? formatHoursArabic(rangeDuration) : '0 ساعة'}
                </strong>
                {isOvernightRange && (
                  <span className="text-xs font-semibold text-amber-700">
                    · وردية ليلية (عبور منتصف الليل)
                  </span>
                )}
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-base font-bold text-amber-400 transition-colors hover:bg-slate-800"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span>حفظ ساعات الونش</span>
            </button>
          </form>
        )}

        {/* Mode 3: Direct Hours Entry */}
        {mode === 'direct' && (
          <form onSubmit={handleSaveDirect} className="space-y-4">
            <div>
              <label htmlFor="crane-direct-hours" className="mb-1.5 block text-sm font-semibold text-slate-700">
                عدد ساعات العمل المباشر
              </label>
              <input
                id="crane-direct-hours"
                type="number"
                step="0.25"
                min="0.1"
                max="24"
                value={directHours}
                onChange={(e) => setDirectHours(e.target.value)}
                className="min-h-[52px] w-full rounded-xl border border-slate-300 bg-white px-4 font-mono text-xl font-bold text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-slate-500">اختيار سريع:</span>
              {DIRECT_PRESETS.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => setDirectHours(String(h))}
                  className={`min-h-[40px] rounded-lg border px-3.5 text-sm font-bold tabular-nums transition-colors ${
                    Number(directHours) === h
                      ? 'border-slate-900 bg-slate-900 text-amber-400'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {h} س
                </button>
              ))}
            </div>

            <button
              type="submit"
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-base font-bold text-amber-400 transition-colors hover:bg-slate-800"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span>حفظ الساعات المباشرة</span>
            </button>
          </form>
        )}

        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
            {error}
          </p>
        )}
        {feedback && (
          <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
            {feedback}
          </p>
        )}
      </section>

      {/* Crane Logs List */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">سجل تشغيل الونش</h2>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {sortedLogs.length} سجل
          </span>
        </div>

        {sortedLogs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
            <p className="text-sm font-medium text-slate-600">لا توجد سجلات عمل للونش حتى الآن.</p>
            <p className="mt-1 text-xs text-slate-400">ابدأ المؤقت أو أدخل الساعات من النموذج.</p>
          </div>
        ) : (
          <ul data-testid="crane-logs-list" className="divide-y divide-slate-100">
            {sortedLogs.map((log) => {
              const modeLabel =
                log.mode === 'timer'
                  ? 'مؤقت مباشر'
                  : log.mode === 'range'
                    ? 'من ساعة لكام'
                    : 'إدخال مباشر';
              return (
                <li key={log.id} className="flex items-start justify-between gap-3 py-3.5 first:pt-0 last:pb-0">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-bold text-slate-900 tabular-nums">
                      <span>{formatNumber(log.duration_hours)} ساعة</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="text-xs font-semibold text-slate-600">{modeLabel}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                      <span>{formatArabicDate(log.date)}</span>
                      {log.start_time && log.end_time && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-slate-700 tabular-nums">
                            {log.start_time} ← {log.end_time}
                          </span>
                        </>
                      )}
                    </div>
                    {log.notes && (
                      <p className="text-xs text-slate-600">{log.notes}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteLog(log.id)}
                    aria-label={`حذف سجل الونش بتاريخ ${log.date} (${log.duration_hours} ساعة)`}
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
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
  );
};
