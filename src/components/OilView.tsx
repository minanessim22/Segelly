import React, { useState } from 'react';
import { Check, Droplets, Gauge, Plus, Wrench } from 'lucide-react';
import type { OilChange } from '../types/fleet';
import { formatCurrencyEGP, formatNumber, type MaintenanceStatus } from '../utils/calculations';
import { formatArabicDate, getLocalDateString } from '../utils/time';
import { tapFeedback } from '../utils/haptics';
import { DeleteButton } from './DeleteButton';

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

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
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
    tapFeedback(12);
    setNotes('');
    setError('');
    setFeedback('تم تسجيل تغيير الزيت وتحديث موعد الصيانة القادم');
    window.setTimeout(() => setFeedback(''), 3200);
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
        ? 'اقترب الموعد'
        : maintenance.status === 'ok'
          ? 'الزيت بحالة جيدة'
          : 'لم يُسجل غيار بعد';

  const latestOil = maintenance.latestOilChange;
  const intervalTotal = latestOil ? Math.max(0, latestOil.next_due_km - latestOil.current_km) : 0;
  const consumed = latestOil
    ? Math.min(
        intervalTotal,
        Math.max(0, (maintenance.latestOdometer ?? latestOil.current_km) - latestOil.current_km)
      )
    : 0;
  const progressPercent = intervalTotal > 0 ? Math.min(100, (consumed / intervalTotal) * 100) : 0;
  const isOverdue = maintenance.status === 'overdue';

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-head__title">الصيانة والزيت</h1>
          <p className="page-head__sub">
            سجل تغييرات الزيت والفلتر، ويقارن التطبيق عداد السيارة بالموعد القادم تلقائياً.
          </p>
        </div>
        <div className="page-head__aside">
          <span>زيوت وصيانة</span>
        </div>
      </div>

      <section className={`panel panel--dark ${isOverdue ? '' : ''}`} aria-label="حالة الصيانة">
        <div className="panel__body">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex h-9 w-9 items-center justify-center"
                  style={{
                    background: isOverdue ? 'var(--red)' : 'var(--yellow)',
                    color: isOverdue ? '#fff' : 'var(--ink)',
                    borderRadius: 2,
                  }}
                >
                  <Wrench size={18} aria-hidden="true" />
                </span>
                <div>
                  <span style={{ display: 'block', color: '#aeb6ae', fontSize: 11, fontWeight: 600 }}>
                    حالة الزيت
                  </span>
                  <strong style={{ display: 'block', color: '#fffdf4', fontSize: 17 }}>
                    {statusLabel}
                  </strong>
                </div>
              </div>
            </div>

            <div className="text-left">
              <span style={{ display: 'block', color: '#aeb6ae', fontSize: 11 }}>المسافة المتبقية</span>
              <strong
                className="mono"
                style={{
                  display: 'block',
                  color: isOverdue ? '#ff8a78' : 'var(--yellow)',
                  fontSize: 30,
                  lineHeight: 1.1,
                }}
              >
                {maintenance.remainingKm !== null
                  ? formatNumber(maintenance.remainingKm)
                  : '—'}{' '}
                <small style={{ color: '#aeb6ae', fontFamily: 'var(--font-body)', fontSize: 11 }}>
                  كم
                </small>
              </strong>
            </div>
          </div>

          <div className="mt-4">
            <div className="progress">
              <div
                className={`progress__bar ${isOverdue ? 'progress__bar--overdue' : ''}`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="progress__labels" style={{ color: '#aeb6ae' }}>
              <span>
                آخر تغيير:{' '}
                <strong className="mono" style={{ color: '#fffdf4' }}>
                  {latestOil ? formatNumber(latestOil.current_km) : '—'}
                </strong>{' '}
                كم
              </span>
              <span>
                الموعد القادم:{' '}
                <strong className="mono" style={{ color: '#fffdf4' }}>
                  {latestOil ? formatNumber(latestOil.next_due_km) : '—'}
                </strong>{' '}
                كم
              </span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="stat stat--dark" style={{ borderColor: '#3b443c', background: '#1e2620' }}>
              <span className="stat__label">أحدث عداد</span>
              <span className="stat__value" style={{ fontSize: 21 }}>
                {maintenance.latestOdometer !== null
                  ? formatNumber(maintenance.latestOdometer)
                  : '—'}
                <span className="stat__unit">كم</span>
              </span>
            </div>
            <div className="stat stat--dark" style={{ borderColor: '#3b443c', background: '#1e2620' }}>
              <span className="stat__label">الموعد القادم</span>
              <span className="stat__value" style={{ fontSize: 21 }}>
                {latestOil ? formatNumber(latestOil.next_due_km) : '—'}
                <span className="stat__unit">كم</span>
              </span>
            </div>
            <div className="stat stat--dark" style={{ borderColor: '#3b443c', background: '#1e2620' }}>
              <span className="stat__label">الفلتر</span>
              <span className="stat__value" style={{ fontSize: 19 }}>
                {latestOil ? (latestOil.filter_changed ? 'مُغيّر' : 'لم يُغيّر') : '—'}
              </span>
            </div>
            <div className="stat stat--dark" style={{ borderColor: '#3b443c', background: '#1e2620' }}>
              <span className="stat__label">آخر نوع زيت</span>
              <span className="stat__value" style={{ fontSize: 13, lineHeight: 1.35 }}>
                {latestOil ? latestOil.oil_type : '—'}
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="split split--reverse">
        <section className="panel panel--accent">
          <div className="panel__head">
            <div>
              <h2 className="panel__title">تسجيل تغيير زيت</h2>
              <p className="panel__sub">حدّد العداد الحالي والموعد القادم.</p>
            </div>
            <span className="panel__meta">صيانة</span>
          </div>

          <div className="panel__body">
            <form onSubmit={handleSubmit} className="form-stack">
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="oil-date" className="field__label">
                    التاريخ
                  </label>
                  <input
                    id="oil-date"
                    type="date"
                    value={date}
                    onChange={(event) => setDate(event.target.value)}
                    className="input"
                  />
                  <span className="field__hint">{formatArabicDate(date)}</span>
                </div>

                <div className="field">
                  <label htmlFor="oil-type" className="field__label">
                    نوع الزيت
                  </label>
                  <input
                    id="oil-type"
                    type="text"
                    value={oilType}
                    onChange={(event) => setOilType(event.target.value)}
                    className="input"
                  />
                </div>
              </div>

              <div className="segmented" role="group" aria-label="مدة الزيت">
                {OIL_PRESETS.map((preset, index) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setOilType(preset);
                      if (preset.includes('10,000')) applyInterval(10000);
                      else if (preset.includes('15,000')) applyInterval(15000);
                      else applyInterval(5000);
                    }}
                    aria-pressed={oilType === preset}
                    className="segmented__btn"
                    style={{ fontSize: 11 }}
                  >
                    {index === 0 ? '5,000 كم' : index === 1 ? '10,000 كم' : '15,000 كم'}
                  </button>
                ))}
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="oil-current-km" className="field__label">
                    العداد الحالي (كم)
                  </label>
                  <input
                    id="oil-current-km"
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min="1"
                    value={currentKm}
                    onChange={(event) => setCurrentKm(event.target.value)}
                    className="input input--number"
                  />
                </div>

                <div className="field">
                  <label htmlFor="oil-next-km" className="field__label">
                    التغيير القادم (كم)
                  </label>
                  <input
                    id="oil-next-km"
                    type="number"
                    inputMode="numeric"
                    step="1"
                    min="1"
                    value={nextDueKm}
                    onChange={(event) => setNextDueKm(event.target.value)}
                    className="input input--number"
                  />
                </div>
              </div>

              <div className="btn-row">
                <button type="button" onClick={() => applyInterval(5000)} className="btn btn--sm btn--ghost">
                  + 5,000 كم
                </button>
                <button type="button" onClick={() => applyInterval(10000)} className="btn btn--sm btn--ghost">
                  + 10,000 كم
                </button>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="oil-cost" className="field__label">
                    التكلفة (ج.م)
                  </label>
                  <input
                    id="oil-cost"
                    type="number"
                    inputMode="decimal"
                    step="1"
                    min="0"
                    value={cost}
                    onChange={(event) => setCost(event.target.value)}
                    className="input input--number"
                  />
                </div>

                <div className="field" style={{ justifyContent: 'flex-end' }}>
                  <span className="field__label">تغيير الفلتر</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={filterChanged}
                    onClick={() => setFilterChanged((value) => !value)}
                    className={`btn ${filterChanged ? 'btn--secondary' : 'btn--outline'} btn--block`}
                    style={{ minHeight: 48 }}
                  >
                    <Check
                      aria-hidden="true"
                      style={{ opacity: filterChanged ? 1 : 0.3 }}
                    />
                    <span>{filterChanged ? 'تم تغيير الفلتر' : 'بدون تغيير فلتر'}</span>
                  </button>
                </div>
              </div>

              <div className="field">
                <label htmlFor="oil-notes" className="field__label">
                  ملاحظات الصيانة
                </label>
                <input
                  id="oil-notes"
                  type="text"
                  placeholder="مثال: فلتر زيت + فلتر جاز"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  className="input"
                />
              </div>

              <button type="submit" className="btn btn--primary btn--lg btn--block">
                <Plus aria-hidden="true" />
                <span>حفظ سجل تغيير الزيت</span>
              </button>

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
            </form>
          </div>
        </section>

        <section className="panel" aria-labelledby="oil-log-title">
          <div className="panel__head">
            <div>
              <h2 id="oil-log-title" className="panel__title">
                سجل الصيانة
              </h2>
              <p className="panel__sub">كل تغيير زيت وفلتر مع العداد والتكلفة.</p>
            </div>
            <span className="panel__meta">{sortedLogs.length} سجل</span>
          </div>
          <div className="panel__body">
            {sortedLogs.length === 0 ? (
              <div className="ledger__empty">
                <strong>لا توجد سجلات صيانة</strong>
                أضف أول تغيير زيت لتشغيل تنبيه الصيانة.
              </div>
            ) : (
              <ul data-testid="oil-logs-list" className="ledger">
                {sortedLogs.map((log) => (
                  <li key={log.id} className="ledger__row">
                    <div className="ledger__main">
                      <div className="ledger__title">
                        <Droplets size={14} aria-hidden="true" />
                        <span>{log.oil_type}</span>
                      </div>
                      <div className="ledger__meta">
                        <span>{formatArabicDate(log.date)}</span>
                        <span className="mono">
                          {formatNumber(log.current_km)} ← {formatNumber(log.next_due_km)} كم
                        </span>
                        <span>{log.filter_changed ? 'فلتر مُغيّر' : 'بدون فلتر'}</span>
                      </div>
                      {log.notes && <p className="ledger__notes">{log.notes}</p>}
                      <div className="inline-meta mt-1">
                        <Gauge size={12} aria-hidden="true" />
                        <span>{formatCurrencyEGP(log.cost)}</span>
                      </div>
                    </div>
                    <DeleteButton
                      label={`سجل الزيت بتاريخ ${log.date}`}
                      onConfirm={() => onDeleteLog(log.id)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
