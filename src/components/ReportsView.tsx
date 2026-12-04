import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  FileSpreadsheet,
  HardDrive,
  Printer,
} from 'lucide-react';
import type {
  DateFilterPreset,
  FleetDatabaseSnapshot,
  ReportFilter,
} from '../types/fleet';
import {
  computeOperationsReport,
  formatCurrencyEGP,
  formatNumber,
} from '../utils/calculations';
import { downloadExcelReport, generateWhatsAppReport } from '../utils/export';
import { driverDisplayName } from '../utils/drivers';
import { formatArabicDate, getLocalDateString } from '../utils/time';
import { PayrollReport } from './PayrollReport';

interface ReportsViewProps {
  snapshot: FleetDatabaseSnapshot;
}

const PRESETS: { id: DateFilterPreset; label: string }[] = [
  { id: 'today', label: 'اليوم' },
  { id: 'week', label: 'الأسبوع' },
  { id: 'month', label: 'الشهر' },
  { id: 'custom', label: 'مخصص' },
];

export const ReportsView: React.FC<ReportsViewProps> = ({ snapshot }) => {
  const today = getLocalDateString();
  const [filter, setFilter] = useState<ReportFilter>({
    preset: 'month',
    customFrom: today,
    customTo: today,
    driverId: 'all',
  });

  const [copiedReport, setCopiedReport] = useState(false);
  const [printMode, setPrintMode] = useState<'all' | 'payroll'>('all');

  useEffect(() => {
    const resetPrintMode = () => setPrintMode('all');
    window.addEventListener('afterprint', resetPrintMode);
    return () => window.removeEventListener('afterprint', resetPrintMode);
  }, []);

  const handlePrintAll = () => {
    setPrintMode('all');
    window.setTimeout(() => window.print(), 60);
  };

  const handlePrintPayroll = () => {
    setPrintMode('payroll');
    window.setTimeout(() => window.print(), 80);
  };

  const report = useMemo(
    () =>
      computeOperationsReport({
        craneLogs: snapshot.crane_logs,
        drivers: snapshot.drivers,
        truckShifts: snapshot.truck_shifts,
        fuelLogs: snapshot.fuel_logs,
        oilChanges: snapshot.oil_changes,
        filter,
      }),
    [snapshot, filter]
  );

  const selectedDriverName =
    filter.driverId === 'all'
      ? undefined
      : snapshot.drivers.find((driver) => driver.id === filter.driverId)?.name;

  const whatsappText = useMemo(
    () => generateWhatsAppReport(report, selectedDriverName),
    [report, selectedDriverName]
  );

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(whatsappText);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = whatsappText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedReport(true);
    window.setTimeout(() => setCopiedReport(false), 3200);
  };

  return (
    <div className="stack reports-page" data-print-mode={printMode}>
      <div className="page-head no-print">
        <div>
          <h1 className="page-head__title">التقارير والتصدير</h1>
          <p className="page-head__sub">
            كشف قبض شهري وساعات التشغيل والمستحقات والمصروفات، مع نسخ التقرير أو طباعة PDF أو تصدير إكسل.
          </p>
        </div>
        <div className="page-head__aside">
          <span className="mono">{formatArabicDate(report.dateFrom)}</span>
        </div>
      </div>

      <div className="print-only full-report-print-head" style={{ marginBottom: 12 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700 }}>تقرير تشغيل المعدات</h1>
        <p style={{ marginTop: 3, fontSize: 12 }}>
          الفترة: {formatArabicDate(report.dateFrom)} إلى {formatArabicDate(report.dateTo)}
          {selectedDriverName ? ` · السائق: ${selectedDriverName}` : ''}
        </p>
      </div>

      <PayrollReport snapshot={snapshot} onPrintPayroll={handlePrintPayroll} />

      <div className="reports-operations stack">
        <section className="panel no-print" aria-label="عوامل تصفية التقارير">
        <div className="panel__head">
          <div>
            <h2 className="panel__title">نطاق التقرير</h2>
            <p className="panel__sub">
              من {formatArabicDate(report.dateFrom)} إلى {formatArabicDate(report.dateTo)}
            </p>
          </div>
          <span className="panel__meta">تصفية</span>
        </div>

        <div className="panel__body">
          <div className="report-filters">
            <div className="segmented segmented--4" role="group" aria-label="تصفية حسب الفترة">
              {PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setFilter((prev) => ({ ...prev, preset: preset.id }))}
                  aria-pressed={filter.preset === preset.id}
                  className="segmented__btn"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="filter-row">
              <div className="field">
                <label htmlFor="report-driver-filter" className="field__label">
                  السائق
                </label>
                <select
                  id="report-driver-filter"
                  value={filter.driverId}
                  onChange={(event) =>
                    setFilter((prev) => ({ ...prev, driverId: event.target.value }))
                  }
                  className="select"
                >
                  <option value="all">كل السائقين</option>
                  {snapshot.drivers.map((driver) => (
                    <option key={driver.id} value={driver.id}>
                      {driver.name} {!driver.is_active ? '(سابق)' : ''}
                    </option>
                  ))}
                </select>
                <span className="field__hint">اختيار السائق يصفّي ورديات النقل ومستحقاته.</span>
              </div>

              {filter.preset === 'custom' && (
                <div className="form-grid">
                  <div className="field">
                    <label htmlFor="custom-from" className="field__label">
                      من تاريخ
                    </label>
                    <input
                      id="custom-from"
                      type="date"
                      value={filter.customFrom}
                      onChange={(event) =>
                        setFilter((prev) => ({ ...prev, customFrom: event.target.value }))
                      }
                      className="input"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="custom-to" className="field__label">
                      إلى تاريخ
                    </label>
                    <input
                      id="custom-to"
                      type="date"
                      value={filter.customTo}
                      onChange={(event) =>
                        setFilter((prev) => ({ ...prev, customTo: event.target.value }))
                      }
                      className="input"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="export-grid">
              <button type="button" onClick={handleCopyReport} className="btn btn--primary">
                {copiedReport ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                <span>{copiedReport ? 'تم نسخ التقرير' : 'نسخ التقرير'}</span>
              </button>

              <button
                type="button"
                onClick={() => void downloadExcelReport(report, snapshot.drivers)}
                className="btn btn--secondary"
              >
                <FileSpreadsheet aria-hidden="true" />
                <span>إكسل</span>
              </button>

              <button type="button" onClick={handlePrintAll} className="btn btn--outline btn--span">
                <Printer aria-hidden="true" />
                <span>طباعة / PDF</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="stat-grid stat-grid--reports" aria-label="ملخص المؤشرات">
        <div className="stat stat--accent">
          <span className="stat__label">ساعات الونش</span>
          <span className="stat__value">
            {formatNumber(report.totalCraneHours)}
            <span className="stat__unit">س</span>
          </span>
          <span className="stat__hint">{report.filteredCraneLogs.length} عملية تشغيل</span>
        </div>
        <div className="stat">
          <span className="stat__label">ساعات الربع نقل</span>
          <span className="stat__value">
            {formatNumber(report.totalTruckOperatingHours)}
            <span className="stat__unit">س</span>
          </span>
          <span className="stat__hint">
            ساعات السائقين {formatNumber(report.totalDriverWorkedHours)} س
          </span>
        </div>
        <div className="stat">
          <span className="stat__label">مستحقات السائقين</span>
          <span className="stat__value" style={{ fontSize: 21 }}>
            {formatCurrencyEGP(report.totalDriverWages)}
          </span>
          <span className="stat__hint">{report.driverBreakdown.length} سائق في الفترة</span>
        </div>
        <div className="stat">
          <span className="stat__label">السولار</span>
          <span className="stat__value" style={{ fontSize: 21 }}>
            {formatCurrencyEGP(report.totalFuelCost)}
          </span>
          <span className="stat__hint">
            {formatNumber(report.totalFuelLiters)} لتر
            {report.averageKmPerLiter
              ? ` · ${formatNumber(report.averageKmPerLiter)} كم/لتر`
              : ''}
          </span>
        </div>
        <div className="stat stat--wide">
          <span className="stat__label">الزيت والصيانة</span>
          <span className="stat__value" style={{ fontSize: 21 }}>
            {formatCurrencyEGP(report.totalOilCost)}
          </span>
          <span className="stat__hint">إجمالي المصروفات {formatCurrencyEGP(report.totalExpenses)}</span>
        </div>
      </section>
      <section className="panel" aria-labelledby="driver-breakdown-title">
        <div className="panel__head">
          <div>
            <h2 id="driver-breakdown-title" className="panel__title">
              تفصيل السائقين
            </h2>
            <p className="panel__sub">الورديات وأيام العمل والساعات والأجر المستحق.</p>
          </div>
          <span className="panel__meta">{report.driverBreakdown.length} سائق</span>
        </div>
        <div className="panel__body">
          {report.driverBreakdown.length === 0 ? (
            <div className="ledger__empty">
              <strong>لا توجد ورديات سائقين في الفترة</strong>
              غيّر نطاق التاريخ أو أضف وردية من تبويب الربع نقل.
            </div>
          ) : (
            <div className="breakdown-list">
              {report.driverBreakdown.map((row) => (
                <div key={row.driver.id} className="breakdown-row">
                  <div className="breakdown-row__top">
                    <span className="breakdown-row__name">
                      {row.driver.name}
                      <span
                        className="breakdown-row__meta"
                        style={{ marginInlineStart: 6, color: row.driver.is_active ? 'var(--green)' : 'var(--muted)' }}
                      >
                        {row.driver.is_active ? 'نشط' : 'سابق'}
                      </span>
                    </span>
                    <span className="breakdown-row__wage">{formatCurrencyEGP(row.totalWage)}</span>
                  </div>
                  <div className="breakdown-row__meta">
                    <span>
                      {formatCurrencyEGP(row.driver.rate)} /{' '}
                      {row.driver.pay_type === 'daily' ? 'يومية' : 'ساعة'}
                    </span>
                    <span>{row.shiftsCount} وردية</span>
                    <span>{row.distinctDaysCount} يوم عمل</span>
                    <span>{formatNumber(row.totalDriverHours)} س سائق</span>
                    <span>{formatNumber(row.totalTruckHours)} س سيارة</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {report.internalShiftsCount > 0 && (
            <p className="notice notice--info mt-3">
              <HardDrive aria-hidden="true" />
              <span>
                {report.internalShiftsCount} سهرة قادها المالك أو الوالد، بإجمالي{' '}
                {formatNumber(report.internalDriverHours)} ساعة، ولا تدخل ضمن مستحقات السائقين.
              </span>
            </p>
          )}
        </div>
      </section>

      <div className="split">
        <section className="panel print-break-inside-avoid" aria-labelledby="report-crane-title">
          <div className="panel__head">
            <div>
              <h2 id="report-crane-title" className="panel__title">
                سجل الونش
              </h2>
              <p className="panel__sub">{report.filteredCraneLogs.length} سجل في الفترة.</p>
            </div>
          </div>
          <div className="panel__body">
            {report.filteredCraneLogs.length === 0 ? (
              <p className="ledger__empty">لا توجد سجلات ونش في هذه الفترة.</p>
            ) : (
              <ul className="ledger">
                {report.filteredCraneLogs.map((log) => (
                  <li key={log.id} className="ledger__row">
                    <div className="ledger__main">
                      <div className="ledger__title">
                        <span>{formatArabicDate(log.date)}</span>
                        <span className="mode-label">
                          {log.mode === 'timer'
                            ? 'مؤقت'
                            : log.mode === 'range'
                              ? 'فترة'
                              : 'مباشر'}
                        </span>
                      </div>
                      {log.start_time && log.end_time && (
                        <div className="ledger__meta mono" dir="ltr">
                          {log.start_time} ← {log.end_time}
                        </div>
                      )}
                      {log.notes && <p className="ledger__notes">{log.notes}</p>}
                    </div>
                    <span className="ledger__value">
                      {formatNumber(log.duration_hours)}
                      <span> س</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="panel print-break-inside-avoid" aria-labelledby="report-truck-title">
          <div className="panel__head">
            <div>
              <h2 id="report-truck-title" className="panel__title">
                ورديات الربع نقل
              </h2>
              <p className="panel__sub">{report.filteredTruckShifts.length} وردية في الفترة.</p>
            </div>
          </div>
          <div className="panel__body">
            {report.filteredTruckShifts.length === 0 ? (
              <p className="ledger__empty">لا توجد ورديات في هذه الفترة.</p>
            ) : (
              <ul className="ledger">
                {report.filteredTruckShifts.map((shift) => (
                  <li key={shift.id} className="ledger__row">
                    <div className="ledger__main">
                      <div className="ledger__title">
                        <span>{driverDisplayName(shift.driver_id, snapshot.drivers)}</span>
                        <span className="mode-label">
                          {shift.shift_type === 'evening' ? 'سهرة' : 'نهاري'}
                        </span>
                      </div>
                      <div className="ledger__meta">
                        <span>{formatArabicDate(shift.date)}</span>
                        {shift.start_time && shift.end_time && (
                          <span className="mono" dir="ltr">
                            {shift.start_time} ← {shift.end_time}
                          </span>
                        )}
                      </div>
                    </div>
                    <div style={{ textAlign: 'left' }}>
                      <span className="ledger__value">
                        {formatNumber(shift.truck_hours)}
                        <span> س سيارة</span>
                      </span>
                      <span
                        className="ledger__value"
                        style={{ display: 'block', marginTop: 2, fontSize: 14, color: '#9A4A12' }}
                      >
                        {formatNumber(shift.driver_hours)}
                        <span> س سائق</span>
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      <div className="split">
        <section className="panel print-break-inside-avoid" aria-labelledby="report-fuel-title">
          <div className="panel__head">
            <div>
              <h2 id="report-fuel-title" className="panel__title">
                سجل السولار
              </h2>
              <p className="panel__sub">{report.filteredFuelLogs.length} تفويلة.</p>
            </div>
          </div>
          <div className="panel__body">
            {report.filteredFuelLogs.length === 0 ? (
              <p className="ledger__empty">لا توجد تفويلات في الفترة.</p>
            ) : (
              <ul className="ledger">
                {report.filteredFuelLogs.map((log) => (
                  <li key={log.id} className="ledger__row">
                    <div className="ledger__main">
                      <div className="ledger__title">
                        {formatNumber(log.liters)} لتر · {formatCurrencyEGP(log.cost)}
                      </div>
                      <div className="ledger__meta">
                        {formatArabicDate(log.date)} · <span className="mono">{formatNumber(log.odometer)} كم</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <section className="panel print-break-inside-avoid" aria-labelledby="report-oil-title">
          <div className="panel__head">
            <div>
              <h2 id="report-oil-title" className="panel__title">
                سجل الصيانة
              </h2>
              <p className="panel__sub">{report.filteredOilChanges.length} سجل.</p>
            </div>
          </div>
          <div className="panel__body">
            {report.filteredOilChanges.length === 0 ? (
              <p className="ledger__empty">لا توجد سجلات صيانة في الفترة.</p>
            ) : (
              <ul className="ledger">
                {report.filteredOilChanges.map((log) => (
                  <li key={log.id} className="ledger__row">
                    <div className="ledger__main">
                      <div className="ledger__title">{log.oil_type}</div>
                      <div className="ledger__meta">
                        {formatArabicDate(log.date)} · <span className="mono">{formatNumber(log.current_km)} كم</span>
                      </div>
                    </div>
                    <span className="ledger__value">
                      {formatCurrencyEGP(log.cost)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
      </div>
    </div>
  );
};
