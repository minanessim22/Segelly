import React, { useMemo, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Download,
  FileSpreadsheet,
  MessageCircle,
  Printer,
  RefreshCw,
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
import {
  downloadCsvReport,
  downloadExcelReport,
  generateWhatsAppReport,
} from '../utils/export';
import { formatArabicDate, getLocalDateString } from '../utils/time';
import {
  countUnsyncedRecords,
  getSyncWebhookUrl,
  setSyncWebhookUrl,
} from '../db/storage';

interface ReportsViewProps {
  snapshot: FleetDatabaseSnapshot;
  onTriggerSync: (url: string) => Promise<{ ok: boolean; message: string }>;
  onResetSeed: () => void;
}

const PRESETS: { id: DateFilterPreset; label: string }[] = [
  { id: 'today', label: 'اليوم' },
  { id: 'week', label: 'هذا الأسبوع' },
  { id: 'month', label: 'هذا الشهر' },
  { id: 'custom', label: 'مخصص' },
];

export const ReportsView: React.FC<ReportsViewProps> = ({
  snapshot,
  onTriggerSync,
  onResetSeed,
}) => {
  const today = getLocalDateString();
  const [filter, setFilter] = useState<ReportFilter>({
    preset: 'month',
    customFrom: today,
    customTo: today,
    driverId: 'all',
  });

  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [showWhatsAppPreview, setShowWhatsAppPreview] = useState(false);
  const [syncUrl, setSyncUrl] = useState<string>(() => getSyncWebhookUrl());
  const [syncMessage, setSyncMessage] = useState<string>('');
  const [isSyncing, setIsSyncing] = useState(false);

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
      : snapshot.drivers.find((d) => d.id === filter.driverId)?.name;

  const whatsappText = useMemo(
    () => generateWhatsAppReport(report, selectedDriverName),
    [report, selectedDriverName]
  );

  const handleCopyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(whatsappText);
    } catch {
      // fallback if clipboard API is restricted
      const ta = document.createElement('textarea');
      ta.value = whatsappText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedWhatsApp(true);
    setShowWhatsAppPreview(true);
    window.setTimeout(() => setCopiedWhatsApp(false), 3000);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleSyncSaveAndRun = async () => {
    setSyncWebhookUrl(syncUrl);
    setIsSyncing(true);
    const result = await onTriggerSync(syncUrl);
    setSyncMessage(result.message);
    setIsSyncing(false);
  };

  const handleDownloadJsonBackup = () => {
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `madar-backup-${today}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const unsyncedCount = countUnsyncedRecords(snapshot);
  const driverMap = new Map(snapshot.drivers.map((d) => [d.id, d]));

  return (
    <div className="space-y-6">
      {/* Print Header */}
      <div className="hidden print-only border-b-2 border-slate-900 pb-4 mb-6">
        <h1 className="text-2xl font-bold">تقرير تشغيل المعدات — مدار المعدات</h1>
        <p className="mt-1 text-sm text-slate-700">
          الفترة: {formatArabicDate(report.dateFrom)} إلى {formatArabicDate(report.dateTo)}
          {selectedDriverName ? ` · السائق: ${selectedDriverName}` : ''}
        </p>
      </div>

      {/* Filters & Export Toolbar */}
      <section className="no-print rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-xl font-bold text-slate-900">التقارير والتصدير</h1>
              <p className="mt-0.5 text-xs text-slate-500">
                النطاق المعروض: {formatArabicDate(report.dateFrom)} — {formatArabicDate(report.dateTo)}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="تصفية حسب الفترة الزمنية"
                className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1"
              >
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setFilter((prev) => ({ ...prev, preset: p.id }))}
                    aria-pressed={filter.preset === p.id}
                    className={`min-h-[40px] rounded-lg px-3.5 text-xs font-bold transition-colors sm:text-sm whitespace-nowrap ${
                      filter.preset === p.id
                        ? 'bg-slate-900 text-amber-400 shadow-sm'
                        : 'text-slate-700 hover:bg-white/70'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="min-w-[190px]">
                <label htmlFor="report-driver-filter" className="sr-only">
                  تصفية حسب السائق
                </label>
                <select
                  id="report-driver-filter"
                  value={filter.driverId}
                  onChange={(e) =>
                    setFilter((prev) => ({ ...prev, driverId: e.target.value }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-amber-500 focus:outline-none"
                >
                  <option value="all">كل السائقين</option>
                  {snapshot.drivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} {!d.is_active ? '(سابق)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {filter.preset === 'custom' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 max-w-md">
              <div>
                <label htmlFor="custom-from" className="mb-1 block text-xs font-semibold text-slate-600">
                  من تاريخ
                </label>
                <input
                  id="custom-from"
                  type="date"
                  value={filter.customFrom}
                  onChange={(e) =>
                    setFilter((prev) => ({ ...prev, customFrom: e.target.value }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
                />
              </div>
              <div>
                <label htmlFor="custom-to" className="mb-1 block text-xs font-semibold text-slate-600">
                  إلى تاريخ
                </label>
                <input
                  id="custom-to"
                  type="date"
                  value={filter.customTo}
                  onChange={(e) =>
                    setFilter((prev) => ({ ...prev, customTo: e.target.value }))
                  }
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
                />
              </div>
            </div>
          )}

          {/* Export Buttons */}
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap"
            >
              {copiedWhatsApp ? (
                <Check className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Copy className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{copiedWhatsApp ? 'تم نسخ ملخص واتساب' : 'نسخ ملخص واتساب'}</span>
            </button>

            <a
              href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-sm font-bold text-emerald-900 transition-colors hover:bg-emerald-100 whitespace-nowrap"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>فتح واتساب</span>
            </a>

            <button
              type="button"
              onClick={() => downloadExcelReport(report, snapshot.drivers)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-amber-400 transition-colors hover:bg-slate-800 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              <span>Excel (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={() => downloadCsvReport(report, snapshot.drivers)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-bold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>CSV</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-bold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>طباعة / PDF</span>
            </button>
          </div>
        </div>

        {showWhatsAppPreview && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-900">معاينة نص تقرير واتساب الجاهز للصق</span>
              <button
                type="button"
                onClick={() => setShowWhatsAppPreview(false)}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900"
              >
                إخفاء
              </button>
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-slate-800">
              {whatsappText}
            </pre>
          </div>
        )}
      </section>

      {/* Summary KPIs */}
      <section aria-label="ملخص مؤشرات الأداء" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="block text-xs font-medium text-slate-500">إجمالي ساعات الونش</span>
          <strong data-testid="kpi-crane-hours" className="mt-1.5 block text-2xl font-bold text-slate-900">
            <span className="font-mono tabular-nums">{formatNumber(report.totalCraneHours)}</span> س
          </strong>
          <span className="mt-1 block text-xs text-slate-500 tabular-nums">
            {report.filteredCraneLogs.length} عملية تشغيل
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="block text-xs font-medium text-slate-500">ساعات تشغيل الربع نقل</span>
          <strong data-testid="kpi-truck-hours" className="mt-1.5 block text-2xl font-bold text-slate-900">
            <span className="font-mono tabular-nums">{formatNumber(report.totalTruckOperatingHours)}</span> س
          </strong>
          <span className="mt-1 block text-xs text-slate-500 tabular-nums">
            ساعات السائقين: {formatNumber(report.totalDriverWorkedHours)} س
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="block text-xs font-medium text-slate-500">مستحقات السائقين</span>
          <strong data-testid="kpi-driver-wages" className="mt-1.5 block text-2xl font-bold text-amber-700 tabular-nums">
            {formatCurrencyEGP(report.totalDriverWages)}
          </strong>
          <span className="mt-1 block text-xs text-slate-500 tabular-nums">
            {report.driverBreakdown.length} سائق في الفترة
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="block text-xs font-medium text-slate-500">مصاريف السولار</span>
          <strong data-testid="kpi-fuel-cost" className="mt-1.5 block text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrencyEGP(report.totalFuelCost)}
          </strong>
          <span className="mt-1 block text-xs text-slate-500 tabular-nums">
            {formatNumber(report.totalFuelLiters)} لتر
            {report.averageKmPerLiter ? ` · ${formatNumber(report.averageKmPerLiter)} كم/لتر` : ''}
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <span className="block text-xs font-medium text-slate-500">الزيت والصيانة</span>
          <strong data-testid="kpi-oil-cost" className="mt-1.5 block text-2xl font-bold text-slate-900 tabular-nums">
            {formatCurrencyEGP(report.totalOilCost)}
          </strong>
          <span className="mt-1 block text-xs text-slate-500 tabular-nums">
            إجمالي المصروفات: {formatCurrencyEGP(report.totalExpenses)}
          </span>
        </div>
      </section>

      {/* Per-Driver Wage & Hours Breakdown */}
      <section className="print-break-inside-avoid rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="mb-4 text-base font-bold text-slate-900">تفصيل ساعات ومستحقات السائقين</h2>

        {report.driverBreakdown.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            لا توجد ورديات سائقين مسجلة في الفترة المختارة.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="pb-2.5 pl-3">السائق</th>
                  <th className="pb-2.5 pl-3">الوضع</th>
                  <th className="pb-2.5 pl-3">نظام الأجر</th>
                  <th className="pb-2.5 pl-3">الورديات</th>
                  <th className="pb-2.5 pl-3">أيام العمل</th>
                  <th className="pb-2.5 pl-3">ساعات السائق</th>
                  <th className="pb-2.5 text-left">الأجر المستحق</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.driverBreakdown.map((row) => (
                  <tr key={row.driver.id}>
                    <td className="py-3 pl-3 font-bold text-slate-900">{row.driver.name}</td>
                    <td className="py-3 pl-3 text-xs font-medium text-slate-600">
                      {row.driver.is_active ? 'نشط' : 'غير نشط (تاريخي)'}
                    </td>
                    <td className="py-3 pl-3 text-xs text-slate-700 tabular-nums">
                      {formatCurrencyEGP(row.driver.rate)} / {row.driver.pay_type === 'daily' ? 'يومية' : 'ساعة'}
                    </td>
                    <td className="py-3 pl-3 font-mono tabular-nums">{row.shiftsCount}</td>
                    <td className="py-3 pl-3 font-mono tabular-nums">{row.distinctDaysCount}</td>
                    <td className="py-3 pl-3 font-semibold">
                      <span className="font-mono tabular-nums">{formatNumber(row.totalDriverHours)}</span> س
                    </td>
                    <td className="py-3 text-left font-bold text-slate-900 tabular-nums">
                      {formatCurrencyEGP(row.totalWage)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Filtered Logs Preview (included in Print/PDF) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="print-break-inside-avoid rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            سجل الونش في الفترة ({report.filteredCraneLogs.length})
          </h3>
          {report.filteredCraneLogs.length === 0 ? (
            <p className="text-xs text-slate-500">لا توجد سجلات ونش في هذه الفترة.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs">
              {report.filteredCraneLogs.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-2 py-2">
                  <div>
                    <span className="font-semibold text-slate-800">{formatArabicDate(c.date)}</span>
                    {c.start_time && c.end_time && (
                      <span className="mr-2 text-slate-500 tabular-nums">
                        ({c.start_time} ← {c.end_time})
                      </span>
                    )}
                    {c.notes && <p className="text-slate-500">{c.notes}</p>}
                  </div>
                  <strong className="text-sm font-bold text-slate-900 shrink-0">
                    <span className="font-mono tabular-nums">{formatNumber(c.duration_hours)}</span> س
                  </strong>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="print-break-inside-avoid rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="mb-3 text-sm font-bold text-slate-900">
            سجل الربع نقل في الفترة ({report.filteredTruckShifts.length})
          </h3>
          {report.filteredTruckShifts.length === 0 ? (
            <p className="text-xs text-slate-500">لا توجد ورديات في هذه الفترة.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-xs">
              {report.filteredTruckShifts.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-2 py-2">
                  <div>
                    <span className="font-semibold text-slate-800">
                      {driverMap.get(s.driver_id)?.name ?? 'سائق'}
                    </span>
                    <span className="mr-2 text-slate-500">{formatArabicDate(s.date)}</span>
                    {s.notes && <p className="text-slate-500">{s.notes}</p>}
                  </div>
                  <div className="text-left shrink-0">
                    <span className="block font-bold text-slate-900">
                      سيارة: <span className="font-mono tabular-nums">{formatNumber(s.truck_hours)}</span> س
                    </span>
                    <span className="block font-semibold text-amber-700">
                      سائق: <span className="font-mono tabular-nums">{formatNumber(s.driver_hours)}</span> س
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Offline Backup & Cloud Sync Readiness */}
      <section className="no-print rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Cloud className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <span>التخزين المحلي والمزامنة السحابية</span>
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              جميع السجلات محفوظة محلياً على الجهاز (IndexedDB + LocalStorage) وتعمل بدون إنترنت · سجلات بانتظار المزامنة:{' '}
              <strong className="font-mono tabular-nums">{unsyncedCount}</strong>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleDownloadJsonBackup}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              تصدير نسخة JSON
            </button>
            <button
              type="button"
              onClick={onResetSeed}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              إعادة البيانات التجريبية
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <label htmlFor="sync-webhook-url" className="sr-only">
            رابط المزامنة السحابية الاختياري (Supabase / REST API)
          </label>
          <input
            id="sync-webhook-url"
            type="url"
            dir="ltr"
            placeholder="https://your-project.supabase.co/functions/v1/fleet-sync (اختياري)"
            value={syncUrl}
            onChange={(e) => setSyncUrl(e.target.value)}
            className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-left font-mono text-xs text-slate-900 placeholder:text-right placeholder:font-sans"
          />
          <button
            type="button"
            disabled={isSyncing}
            onClick={handleSyncSaveAndRun}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-amber-400 hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>حفظ ومزامنة السحابة</span>
          </button>
        </div>

        {syncMessage && (
          <p role="status" className="mt-2 text-xs font-semibold text-slate-700">
            {syncMessage}
          </p>
        )}
      </section>
    </div>
  );
};
