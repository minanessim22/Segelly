import React, { useState } from 'react';
import { Fuel, Gauge, Plus, TrendingUp } from 'lucide-react';
import type { FuelLog } from '../types/fleet';
import { calculateFuelEfficiency, formatCurrencyEGP, formatNumber } from '../utils/calculations';
import { formatArabicDate, getLocalDateString } from '../utils/time';
import { tapFeedback } from '../utils/haptics';
import { DeleteButton } from './DeleteButton';

interface FuelViewProps {
  logs: FuelLog[];
  onAddLog: (entry: Omit<FuelLog, 'id' | 'created_at' | 'is_synced'>) => void;
  onDeleteLog: (id: string) => void;
}

export const FuelView: React.FC<FuelViewProps> = ({ logs, onAddLog, onDeleteLog }) => {
  const maxOdometer = logs.reduce((max, log) => (log.odometer > max ? log.odometer : max), 0);
  const { byId: efficiencyById, averageKmPerLiter } = calculateFuelEfficiency(logs);

  const [date, setDate] = useState<string>(() => getLocalDateString());
  const [liters, setLiters] = useState<string>('45');
  const [cost, setCost] = useState<string>('608');
  const [odometer, setOdometer] = useState<string>(() =>
    maxOdometer > 0 ? String(maxOdometer + 250) : '145000'
  );
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [feedback, setFeedback] = useState<string>('');

  const totalLiters = logs.reduce((sum, log) => sum + log.liters, 0);
  const totalCost = logs.reduce((sum, log) => sum + log.cost, 0);
  const belowLatestOdometer = Number(odometer) > 0 && Number(odometer) < maxOdometer;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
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
    tapFeedback(12);
    setNotes('');
    setOdometer(String(Math.round(parsedOdo) + 250));
    setError('');
    setFeedback('تم تسجيل التفويلة وحساب كفاءة الاستهلاك');
    window.setTimeout(() => setFeedback(''), 3200);
  };

  const sortedLogs = [...logs].sort(
    (a, b) => b.odometer - a.odometer || b.date.localeCompare(a.date)
  );

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-head__title">السولار والاستهلاك</h1>
          <p className="page-head__sub">
            كل تفويلة تُقارن بقراءة العداد السابقة لحساب كم/لتر ومراقبة أي استهلاك غير طبيعي.
          </p>
        </div>
        <div className="page-head__aside">
          <span>{logs.length} تفويلة</span>
        </div>
      </div>

      <section className="stat-grid" aria-label="مؤشرات الوقود">
        <div className="stat stat--accent">
          <span className="stat__label">إجمالي السولار</span>
          <span className="stat__value">
            {formatNumber(totalLiters)}
            <span className="stat__unit">لتر</span>
          </span>
          <span className="stat__hint">{logs.length} تفويلة مسجلة</span>
        </div>
        <div className="stat">
          <span className="stat__label">إجمالي التكلفة</span>
          <span className="stat__value" style={{ fontSize: 21 }}>
            {formatCurrencyEGP(totalCost)}
          </span>
          <span className="stat__hint">من واقع كل التفويلات</span>
        </div>
        <div className="stat stat--dark">
          <span className="stat__label">متوسط الكفاءة</span>
          <span className="stat__value">
            {averageKmPerLiter !== null ? formatNumber(averageKmPerLiter) : '—'}
            <span className="stat__unit">كم/لتر</span>
          </span>
          <span className="stat__hint">
            {averageKmPerLiter !== null ? 'بين آخر القراءات' : 'أضف تفويلة ثانية للحساب'}
          </span>
        </div>
        <div className="stat">
          <span className="stat__label">أحدث قراءة عداد</span>
          <span className="stat__value">
            {maxOdometer > 0 ? formatNumber(maxOdometer) : '—'}
            <span className="stat__unit">كم</span>
          </span>
          <span className="stat__hint">أعلى قراءة مسجلة</span>
        </div>
      </section>

      <div className="split split--reverse">
        <section className="panel panel--accent">
          <div className="panel__head">
            <div>
              <h2 className="panel__title">تسجيل تفويلة</h2>
              <p className="panel__sub">الكمية والتكلفة وقراءة العداد.</p>
            </div>
            <span className="panel__meta">وقود</span>
          </div>

          <div className="panel__body">
            <form onSubmit={handleSubmit} className="form-stack">
              <div className="field">
                <label htmlFor="fuel-date" className="field__label">
                  التاريخ
                </label>
                <input
                  id="fuel-date"
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  className="input"
                />
                <span className="field__hint">{formatArabicDate(date)}</span>
              </div>

              <div className="form-grid">
                <div className="field">
                  <label htmlFor="fuel-liters" className="field__label">
                    الكمية (لتر)
                  </label>
                  <input
                    id="fuel-liters"
                    type="number"
                    inputMode="decimal"
                    step="0.1"
                    min="1"
                    value={liters}
                    onChange={(event) => setLiters(event.target.value)}
                    className="input input--number"
                  />
                </div>

                <div className="field">
                  <label htmlFor="fuel-cost" className="field__label">
                    التكلفة (ج.م)
                  </label>
                  <input
                    id="fuel-cost"
                    type="number"
                    inputMode="decimal"
                    step="1"
                    min="0"
                    value={cost}
                    onChange={(event) => setCost(event.target.value)}
                    className="input input--number"
                  />
                </div>
              </div>

              <div className="field">
                <div className="field__row">
                  <label htmlFor="fuel-odometer" className="field__label">
                    قراءة العداد الحالية (كم)
                  </label>
                  {maxOdometer > 0 && (
                    <span className="field__hint mono">السابق {formatNumber(maxOdometer)} كم</span>
                  )}
                </div>
                <input
                  id="fuel-odometer"
                  type="number"
                  inputMode="numeric"
                  step="1"
                  min="1"
                  value={odometer}
                  onChange={(event) => setOdometer(event.target.value)}
                  className="input input--number input--large"
                />
              </div>

              {belowLatestOdometer && (
                <p className="notice notice--warn">
                  <Gauge aria-hidden="true" />
                  <span>
                    القراءة أقل من آخر عداد مسجل. مسموح بها فقط إذا كانت تفويلة قديمة تُدخل بأثر رجعي.
                  </span>
                </p>
              )}

              <div className="field">
                <label htmlFor="fuel-notes" className="field__label">
                  ملاحظات المحطة / المركبة
                </label>
                <input
                  id="fuel-notes"
                  type="text"
                  placeholder="مثال: تفويل تانك كامل"
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  className="input"
                />
              </div>

              <button type="submit" className="btn btn--primary btn--lg btn--block">
                <Plus aria-hidden="true" />
                <span>حفظ سجل السولار</span>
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

        <section className="panel" aria-labelledby="fuel-log-title">
          <div className="panel__head">
            <div>
              <h2 id="fuel-log-title" className="panel__title">
                سجل السولار
              </h2>
              <p className="panel__sub">الكفاءة محسوبة بين كل قراءة والتي قبلها.</p>
            </div>
            <span className="panel__meta">{sortedLogs.length} تفويلة</span>
          </div>
          <div className="panel__body">
            {sortedLogs.length === 0 ? (
              <div className="ledger__empty">
                <strong>لا توجد سجلات وقود</strong>
                أضف أول تفويلة لحساب الاستهلاك.
              </div>
            ) : (
              <ul data-testid="fuel-logs-list" className="ledger">
                {sortedLogs.map((log) => {
                  const efficiency = efficiencyById[log.id];
                  return (
                    <li key={log.id} className="ledger__row">
                      <div className="ledger__main">
                        <div className="ledger__title">
                          <Fuel size={14} aria-hidden="true" />
                          <span>{formatNumber(log.liters)} لتر</span>
                          <span style={{ color: 'var(--muted)', fontWeight: 500 }}>·</span>
                          <span>{formatCurrencyEGP(log.cost)}</span>
                        </div>
                        <div className="ledger__meta">
                          <span>{formatArabicDate(log.date)}</span>
                          <span className="mono">{formatNumber(log.odometer)} كم</span>
                          {efficiency && (
                            <span
                              className="inline-flex items-center gap-1"
                              style={{ color: 'var(--green)', fontWeight: 600 }}
                            >
                              <TrendingUp size={12} aria-hidden="true" />
                              {formatNumber(efficiency.kmPerLiter)} كم/لتر
                            </span>
                          )}
                        </div>
                        {log.notes && <p className="ledger__notes">{log.notes}</p>}
                      </div>
                      <div className="ledger__actions flex flex-col items-end gap-1">
                        {efficiency && (
                          <span className="ledger__value" style={{ fontSize: 14 }}>
                            +{formatNumber(efficiency.kmDriven)}
                            <span> كم</span>
                          </span>
                        )}
                        <DeleteButton
                          label={`سجل الوقود بتاريخ ${log.date}`}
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
