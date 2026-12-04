import React, { useMemo, useState } from 'react';
import { Check, Copy, Printer } from 'lucide-react';
import type { Driver, FleetDatabaseSnapshot } from '../types/fleet';
import {
  computeOperationsReport,
  formatCurrencyEGP,
  formatNumber,
} from '../utils/calculations';
import {
  formatArabicDate,
  formatArabicMonthYear,
  formatDateTimeArabic,
  getCurrentMonthKey,
  getMonthRange,
} from '../utils/time';
import { tapFeedback } from '../utils/haptics';

interface PayrollReportProps {
  snapshot: FleetDatabaseSnapshot;
  onPrintPayroll: () => void;
}

const MONTH_NAMES = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

interface PayrollRow {
  driver: Driver;
  shiftsCount: number;
  days: number;
  hours: number;
  wage: number;
}

function payrollWhatsAppText(monthLabel: string, rows: PayrollRow[], totalWage: number, internalNote: string): string {
  const lines = [`*كشف قبض ${monthLabel}*`, ''];
  for (const row of rows.filter((entry) => entry.shiftsCount > 0)) {
    lines.push(
      `• ${row.driver.name}: ${formatNumber(row.days)} يوم / ${formatNumber(
        row.hours
      )} ساعة = ${formatCurrencyEGP(row.wage)}`
    );
  }
  lines.push('', `*الإجمالي المستحق: ${formatCurrencyEGP(totalWage)}*`);
  if (internalNote) lines.push('', internalNote);
  return lines.join('\n');
}

export const PayrollReport: React.FC<PayrollReportProps> = ({
  snapshot,
  onPrintPayroll,
}) => {
  const [month, setMonth] = useState<string>(() => getCurrentMonthKey());
  const [copied, setCopied] = useState(false);
  const range = useMemo(() => getMonthRange(month), [month]);
  const monthLabel = useMemo(() => formatArabicMonthYear(month), [month]);
  const selectedYear = Number(month.slice(0, 4));
  const selectedMonth = Number(month.slice(5, 7));
  const currentYear = new Date().getFullYear();
  const yearOptions = useMemo(
    () =>
      Array.from(
        new Set([
          selectedYear,
          currentYear - 3,
          currentYear - 2,
          currentYear - 1,
          currentYear,
          currentYear + 1,
        ])
      ).sort((a, b) => b - a),
    [currentYear, selectedYear]
  );

  const setMonthPart = (nextMonth: number, nextYear: number) => {
    setMonth(`${nextYear}-${String(nextMonth).padStart(2, '0')}`);
  };

  const report = useMemo(
    () =>
      computeOperationsReport({
        craneLogs: snapshot.crane_logs,
        drivers: snapshot.drivers,
        truckShifts: snapshot.truck_shifts,
        fuelLogs: snapshot.fuel_logs,
        oilChanges: snapshot.oil_changes,
        filter: {
          preset: 'custom',
          customFrom: range.from,
          customTo: range.to,
          driverId: 'all',
        },
      }),
    [snapshot, range]
  );

  const rows = useMemo<PayrollRow[]>(() => {
    const breakdownById = new Map(
      report.driverBreakdown.map((entry) => [entry.driver.id, entry])
    );
    return snapshot.drivers
      .filter((driver) => driver.is_active || breakdownById.has(driver.id))
      .sort(
        (a, b) =>
          Number(b.is_active) - Number(a.is_active) ||
          a.name.localeCompare(b.name, 'ar')
      )
      .map((driver) => {
        const entry = breakdownById.get(driver.id);
        return {
          driver,
          shiftsCount: entry?.shiftsCount ?? 0,
          days: entry?.distinctDaysCount ?? 0,
          hours: entry?.totalDriverHours ?? 0,
          wage: entry?.totalWage ?? 0,
        };
      });
  }, [snapshot.drivers, report.driverBreakdown]);

  const totalDays = rows.reduce((sum, row) => sum + row.days, 0);
  const totalHours = rows.reduce((sum, row) => sum + row.hours, 0);
  const totalWage = rows.reduce((sum, row) => sum + row.wage, 0);
  const internalNote =
    report.internalShiftsCount > 0
      ? `سهرات بدون أجر (أنا/والدي): ${report.internalShiftsCount} وردية، ${formatNumber(
          report.internalDriverHours
        )} ساعة.`
      : '';

  const handleCopy = async () => {
    const text = payrollWhatsAppText(monthLabel, rows, totalWage, internalNote);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    tapFeedback();
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2600);
  };

  const paidRows = rows.filter((row) => row.shiftsCount > 0);

  return (
    <section className="panel payroll-panel" aria-labelledby="payroll-title">
      <div className="payroll-print-head">
        <div className="payroll-print-brand">مدار المعدات</div>
        <h1>كشف قبض شهر {monthLabel}</h1>
        <p>
          الفترة: {formatArabicDate(range.from)} إلى {formatArabicDate(range.to)}
          {' · '}تاريخ الطباعة: {formatDateTimeArabic(Date.now())}
        </p>
      </div>

      <div className="panel__head">
        <div>
          <h2 id="payroll-title" className="panel__title">
            كشف القبض الشهري
          </h2>
          <p className="panel__sub">
            مستحقات السائقين عن الشهر المحدد، مع الأيام والساعات والورديات.
          </p>
        </div>
        <span className="panel__meta">{paidRows.length} سائق مستحق</span>
      </div>

      <div className="panel__body">
        <div className="payroll-toolbar no-print">
          <div className="payroll-month-field">
            <span className="field__label">شهر القبض</span>
            <div className="payroll-month-grid">
              <div className="field">
                <label htmlFor="payroll-month" className="field__label">
                  الشهر
                </label>
                <select
                  id="payroll-month"
                  value={selectedMonth}
                  onChange={(event) => setMonthPart(Number(event.target.value), selectedYear)}
                  className="select"
                >
                  {MONTH_NAMES.map((name, index) => (
                    <option key={name} value={index + 1}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="payroll-year" className="field__label">
                  السنة
                </label>
                <select
                  id="payroll-year"
                  value={selectedYear}
                  onChange={(event) => setMonthPart(selectedMonth, Number(event.target.value))}
                  className="select"
                >
                  {yearOptions.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
          <div className="btn-row payroll-actions">
            <button type="button" onClick={onPrintPayroll} className="btn btn--primary">
              <Printer aria-hidden="true" />
              <span>طباعة الكشف / PDF</span>
            </button>
            <button type="button" onClick={handleCopy} className="btn btn--outline">
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              <span>{copied ? 'تم نسخ الكشف' : 'نسخ الكشف'}</span>
            </button>
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="ledger__empty">
            <strong>لا يوجد سائقون في الكشف</strong>
            أضف السائقين من تبويب الربع نقل أولاً.
          </div>
        ) : (
          <div className="payroll-table-wrap">
            <table className="payroll-table">
              <thead>
                <tr>
                  <th scope="col">السائق</th>
                  <th scope="col">أيام العمل</th>
                  <th scope="col">الساعات</th>
                  <th scope="col">المستحق</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.driver.id} className={row.shiftsCount === 0 ? 'payroll-row--empty' : ''}>
                    <td>
                      <div className="payroll-driver">
                        {row.driver.name}
                        {!row.driver.is_active && <span className="payroll-tag">سابق</span>}
                      </div>
                      <div className="payroll-rate">
                        {formatCurrencyEGP(row.driver.rate)} /{' '}
                        {row.driver.pay_type === 'daily' ? 'يومية' : 'ساعة'}
                        {row.shiftsCount === 0 ? ' · لا توجد ورديات' : ` · ${row.shiftsCount} وردية`}
                      </div>
                    </td>
                    <td className="mono">{formatNumber(row.days)}</td>
                    <td className="mono">{formatNumber(row.hours)}</td>
                    <td className="payroll-wage">{formatCurrencyEGP(row.wage)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>الإجمالي</td>
                  <td className="mono">{formatNumber(totalDays)}</td>
                  <td className="mono">{formatNumber(totalHours)}</td>
                  <td className="payroll-wage">{formatCurrencyEGP(totalWage)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {internalNote && <p className="notice notice--info payroll-note">{internalNote}</p>}
        <p className="payroll-footnote">
          الأجور محسوبة من ورديات الربع نقل المسجلة. اليومية تُحسب مرة واحدة لكل يوم عمل، والساعية حسب
          مجموع ساعات السائق.
        </p>
      </div>
    </section>
  );
};
