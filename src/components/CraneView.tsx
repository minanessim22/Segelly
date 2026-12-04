import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  CalendarDays,
  ChevronDown,
  Clock3,
  Hash,
  Play,
  Plus,
  RotateCcw,
  Square,
} from 'lucide-react';
import type { ActiveCraneTimer, CraneInputMode, CraneLog } from '../types/fleet';
import {
  calculateElapsedDurationHours,
  calculateRangeDurationHours,
  dateToTime12,
  formatArabicDate,
  formatDurationHMS,
  formatTime12Arabic,
  formatTimestamp12Arabic,
  getLocalDateString,
  toMinutesFromMidnight,
  type Time12Value,
} from '../utils/time';
import { formatNumber } from '../utils/calculations';
import { tapFeedback } from '../utils/haptics';
import { DeleteButton } from './DeleteButton';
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

const MODES: { id: CraneInputMode; label: string; icon: typeof Clock3 }[] = [
  { id: 'timer', label: 'مؤقت مباشر', icon: Clock3 },
  { id: 'range', label: 'من ساعة لكام', icon: ArrowLeftRight },
  { id: 'direct', label: 'إدخال مباشر', icon: Hash },
];

function durationLabel(hours: number): string {
  if (hours <= 0) return '0 ساعة';
  return `${formatNumber(Math.round(hours * 100) / 100)} ساعة`;
}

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

  const [startTime, setStartTime] = useState<Time12Value>({ hour: 8, minute: 0, period: 'AM' });
  const [endTime, setEndTime] = useState<Time12Value>({ hour: 4, minute: 30, period: 'PM' });
  const [directHours, setDirectHours] = useState<string>('8');
  const [metaOpen, setMetaOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.matchMedia('(min-width: 640px)').matches;
  });

  useEffect(() => {
    if (!activeTimer) return;
    setNowMs(Date.now());
    const interval = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [activeTimer]);

  const showSuccess = (message: string) => {
    setError('');
    setFeedback(message);
    window.setTimeout(() => setFeedback(''), 3200);
  };

  const rangeDuration = calculateRangeDurationHours(startTime, endTime);
  const isOvernightRange =
    rangeDuration > 0 && toMinutesFromMidnight(endTime) < toMinutesFromMidnight(startTime);

  const handleStart = () => {
    setError('');
    tapFeedback(12);
    onStartTimer(date, notes.trim());
    showSuccess('تم بدء المؤقت وحفظ وقت البداية على الجهاز');
  };

  const handleStopAndSave = () => {
    if (!activeTimer) return;
    tapFeedback(16);
    onStopAndSaveTimer();
    setNotes('');
    showSuccess('تم إنهاء الوردية وحفظ ساعات عمل الونش');
  };

  const handleSaveRange = (event: React.FormEvent) => {
    event.preventDefault();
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
    showSuccess(`تم حفظ ${durationLabel(rangeDuration)} للونش`);
  };

  const handleSaveDirect = (event: React.FormEvent) => {
    event.preventDefault();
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
    showSuccess(`تم تسجيل ${durationLabel(rounded)} للونش`);
  };

  const sortedLogs = [...logs].sort(
    (a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)
  );

  const elapsedMs = activeTimer ? Math.max(0, nowMs - activeTimer.start_timestamp) : 0;
  const elapsedHoursLive = activeTimer
    ? calculateElapsedDurationHours(activeTimer.start_timestamp, nowMs)
    : 0;

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-head__title">ساعات الونش</h1>
          <p className="page-head__sub">
            سجّل التشغيل بمؤقت حي، بفترة من ساعة لكام، أو بعدد ساعات مباشر. كل الأوقات بنظام 12 ساعة.
          </p>
        </div>
        <div className="page-head__aside">
          <span>12 ساعة · ص / م</span>
        </div>
      </div>

      <div className="split">
        <section className="panel panel--accent">
          <div className="panel__head">
            <div>
              <h2 className="panel__title">تسجيل وردية جديدة</h2>
              <p className="panel__sub">البيانات تُحفظ على الجهاز فور الإدخال.</p>
            </div>
            <span className="panel__meta">تسجيل التشغيل</span>
          </div>

          <div className="panel__body">
            <div className="form-stack">
              <div className="segmented" role="tablist" aria-label="طرق تسجيل ساعات الونش">
                {MODES.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={mode === item.id}
                      onClick={() => {
                        setMode(item.id);
                        setError('');
                      }}
                      className="segmented__btn"
                    >
                      <Icon aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <details
                className="crane-meta"
                open={metaOpen}
                onToggle={(event) => setMetaOpen(event.currentTarget.open)}
              >
                <summary className="crane-meta__summary">
                  <span className="crane-meta__summary-label">
                    <CalendarDays aria-hidden="true" />
                    التاريخ والملاحظات
                  </span>
                  <span className="crane-meta__hint">
                    {formatArabicDate(activeTimer && mode === 'timer' ? activeTimer.date : date)}
                  </span>
                  <ChevronDown className="crane-meta__chevron" aria-hidden="true" />
                </summary>

                <div className="form-grid crane-meta__body">
                  <div className="field">
                    <label htmlFor="crane-date" className="field__label">
                      تاريخ الوردية
                    </label>
                    <input
                      id="crane-date"
                      type="date"
                      value={activeTimer && mode === 'timer' ? activeTimer.date : date}
                      disabled={Boolean(activeTimer && mode === 'timer')}
                      onChange={(event) => setDate(event.target.value)}
                      className="input"
                    />
                    <span className="field__hint">
                      {formatArabicDate(activeTimer && mode === 'timer' ? activeTimer.date : date)}
                    </span>
                  </div>

                  <div className="field">
                    <label htmlFor="crane-notes" className="field__label">
                      ملاحظات الموقع / العمل
                    </label>
                    <input
                      id="crane-notes"
                      type="text"
                      placeholder="مثال: رفع كمرات موقع العبور"
                      value={activeTimer && mode === 'timer' ? activeTimer.notes : notes}
                      onChange={(event) => {
                        if (activeTimer && mode === 'timer') {
                          onUpdateTimerNotes(event.target.value);
                        } else {
                          setNotes(event.target.value);
                        }
                      }}
                      className="input"
                    />
                  </div>
                </div>
              </details>

              {mode === 'timer' && (
                <div className="timer">
                  <div className="timer__inner">
                    <div className="timer__top">
                      <span className={`timer__status ${activeTimer ? 'is-running' : ''}`}>
                        {activeTimer && <span className="live-dot" aria-hidden="true" />}
                        {activeTimer ? 'قيد التشغيل الآن' : 'جاهز لبدء الشغل'}
                      </span>
                      <span className="timer__start">
                        {activeTimer ? (
                          <>
                            بدأ <strong>{formatTimestamp12Arabic(activeTimer.start_timestamp)}</strong>
                            <br />
                            {formatArabicDate(activeTimer.date)}
                          </>
                        ) : (
                          <>
                            الوقت الحالي{' '}
                            <strong>{formatTime12Arabic(dateToTime12(nowMs))}</strong>
                          </>
                        )}
                      </span>
                    </div>

                    <div
                      className="timer__display"
                      data-testid="crane-stopwatch"
                      role="timer"
                      aria-label="مدة التشغيل"
                    >
                      {formatDurationHMS(elapsedMs)}
                    </div>

                    <p className="timer__sub">
                      {activeTimer ? (
                        <>
                          المدة المحتسبة حتى الآن <strong>{formatNumber(elapsedHoursLive)}</strong> ساعة
                        </>
                      ) : (
                        'وقت البداية يُثبّت على الجهاز ويظل محفوظاً حتى لو أُغلق التطبيق.'
                      )}
                    </p>

                    <div className="timer__actions">
                      {!activeTimer ? (
                        <button type="button" onClick={handleStart} className="btn btn--primary btn--lg btn--block">
                          <Play aria-hidden="true" fill="currentColor" />
                          <span>بدء الشغل</span>
                        </button>
                      ) : (
                        <>
                          <button type="button" onClick={handleStopAndSave} className="btn btn--primary btn--lg">
                            <Square aria-hidden="true" fill="currentColor" />
                            <span>إنهاء وحفظ</span>
                          </button>
                          <button type="button" onClick={onCancelTimer} className="btn timer__cancel">
                            <RotateCcw aria-hidden="true" />
                            <span>إلغاء المؤقت</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {mode === 'range' && (
                <form onSubmit={handleSaveRange} className="form-stack">
                  <div className="form-grid">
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

                  <div className="notice notice--info">
                    <Clock3 aria-hidden="true" />
                    <span>
                      صافي المدة: <strong className="mono">{durationLabel(rangeDuration)}</strong>
                      {isOvernightRange && ' · وردية تمتد بعد منتصف الليل'}
                    </span>
                  </div>

                  <button type="submit" className="btn btn--primary btn--block btn--lg">
                    <Plus aria-hidden="true" />
                    <span>حفظ ساعات الونش</span>
                  </button>
                </form>
              )}

              {mode === 'direct' && (
                <form onSubmit={handleSaveDirect} className="form-stack">
                  <div className="field">
                    <label htmlFor="crane-direct-hours" className="field__label">
                      عدد ساعات العمل
                    </label>
                    <input
                      id="crane-direct-hours"
                      type="number"
                      inputMode="decimal"
                      step="0.25"
                      min="0.1"
                      max="24"
                      value={directHours}
                      onChange={(event) => setDirectHours(event.target.value)}
                      className="input input--number input--large"
                    />
                  </div>

                  <div>
                    <span className="field__hint">اختيار سريع</span>
                    <div className="segmented segmented--5 mt-1">
                      {DIRECT_PRESETS.map((hours) => (
                        <button
                          key={hours}
                          type="button"
                          onClick={() => setDirectHours(String(hours))}
                          aria-pressed={Number(directHours) === hours}
                          className="segmented__btn"
                        >
                          <span className="mono">{hours}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <button type="submit" className="btn btn--primary btn--block btn--lg">
                    <Plus aria-hidden="true" />
                    <span>حفظ الساعات المباشرة</span>
                  </button>
                </form>
              )}

              {error && (
                <p role="alert" className="notice notice--error">
                  {error}
                </p>
              )}
              {feedback && (
                <p role="status" className="notice notice--success">
                  {feedback}
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="panel" aria-labelledby="crane-log-title">
          <div className="panel__head">
            <div>
              <h2 id="crane-log-title" className="panel__title">
                سجل تشغيل الونش
              </h2>
              <p className="panel__sub">آخر الورديات المسجلة على الجهاز.</p>
            </div>
            <span className="panel__meta">{sortedLogs.length} سجل</span>
          </div>
          <div className="panel__body">
            {sortedLogs.length === 0 ? (
              <div className="ledger__empty">
                <strong>لا توجد سجلات بعد</strong>
                ابدأ المؤقت أو أدخل ساعات الوردية لتظهر هنا.
              </div>
            ) : (
              <ul data-testid="crane-logs-list" className="ledger">
                {sortedLogs.map((log) => {
                  const modeLabel =
                    log.mode === 'timer'
                      ? 'مؤقت مباشر'
                      : log.mode === 'range'
                        ? 'من ساعة لكام'
                        : 'إدخال مباشر';
                  return (
                    <li key={log.id} className="ledger__row">
                      <div className="ledger__main">
                        <div className="ledger__meta">
                          <span>{formatArabicDate(log.date)}</span>
                          <span className="mode-label">{modeLabel}</span>
                        </div>
                        {log.start_time && log.end_time && (
                          <div className="ledger__meta mono" dir="ltr">
                            <span>{log.start_time}</span>
                            <span aria-hidden="true">←</span>
                            <span>{log.end_time}</span>
                          </div>
                        )}
                        {log.notes && <p className="ledger__notes">{log.notes}</p>}
                      </div>
                      <div className="ledger__actions flex flex-col items-end gap-1">
                        <span className="ledger__value">
                          {formatNumber(log.duration_hours)}
                          <span> س</span>
                        </span>
                        <DeleteButton
                          label={`سجل الونش بتاريخ ${log.date}`}
                          onConfirm={() => onDeleteLog(log.id)}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
