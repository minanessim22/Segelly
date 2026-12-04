import type { Driver } from '../types/fleet';
import {
  calculateFuelEfficiency,
  formatCurrencyEGP,
  formatNumber,
  type OperationsReport,
} from './calculations';
import { formatArabicDate } from './time';
import { internalDriverLabel } from './drivers';

export function generateWhatsAppReport(report: OperationsReport, selectedDriverName?: string): string {
  const lines: string[] = [
    '*تقرير تشغيل المعدات — مدار المعدات*',
    `الفترة: ${formatArabicDate(report.dateFrom)} إلى ${formatArabicDate(report.dateTo)}`,
  ];

  if (selectedDriverName) {
    lines.push(`السائق المحدد: ${selectedDriverName}`);
  }

  lines.push(
    '',
    '*أولاً: ملخص التشغيل*',
    `• ساعات عمل الونش: ${formatNumber(report.totalCraneHours)} ساعة`,
    `• ساعات تشغيل الربع نقل: ${formatNumber(report.totalTruckOperatingHours)} ساعة`,
    `• إجمالي ساعات السائقين: ${formatNumber(report.totalDriverWorkedHours)} ساعة`
  );

  if (report.driverBreakdown.length > 0) {
    lines.push('', '*ثانياً: حساب السائقين*');
    for (const row of report.driverBreakdown) {
      const payLabel = row.driver.pay_type === 'daily' ? `${row.distinctDaysCount} يومية` : `${formatNumber(row.totalDriverHours)} ساعة`;
      lines.push(
        `• ${row.driver.name}: ${payLabel} (${row.shiftsCount} وردية) = ${formatCurrencyEGP(row.totalWage)}`
      );
    }
    lines.push(`إجمالي مستحقات السائقين: ${formatCurrencyEGP(report.totalDriverWages)}`);
  }

  if (report.internalShiftsCount > 0) {
    lines.push(
      '',
      `• سهرات قادها المالك أو الوالد: ${report.internalShiftsCount} وردية، ${formatNumber(
        report.internalDriverHours
      )} ساعة، بدون أجر.`
    );
  }

  lines.push(
    '',
    '*ثالثاً: السولار والصيانة*',
    `• إجمالي السولار: ${formatNumber(report.totalFuelLiters)} لتر بتكلفة ${formatCurrencyEGP(report.totalFuelCost)}`,
    report.averageKmPerLiter !== null
      ? `• متوسط استهلاك الوقود: ${formatNumber(report.averageKmPerLiter)} كم/لتر`
      : '• متوسط استهلاك الوقود: غير متاح بعد',
    `• مصاريف تغيير الزيت والصيانة: ${formatCurrencyEGP(report.totalOilCost)}`,
    '',
    `*إجمالي المصروفات (أجور + سولار + صيانة): ${formatCurrencyEGP(report.totalExpenses)}*`
  );

  return lines.join('\n');
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvContent(report: OperationsReport, drivers: Driver[]): string {
  const driverNameMap = new Map(drivers.map((d) => [d.id, d.name]));
  const { byId: fuelEff } = calculateFuelEfficiency(report.filteredFuelLogs);

  const rows: string[][] = [
    ['تقرير تشغيل المعدات — مدار المعدات'],
    ['من تاريخ', report.dateFrom, 'إلى تاريخ', report.dateTo],
    [],
    ['ملخص المؤشرات'],
    ['إجمالي ساعات الونش', String(report.totalCraneHours)],
    ['إجمالي ساعات تشغيل الربع نقل', String(report.totalTruckOperatingHours)],
    ['إجمالي ساعات السائقين', String(report.totalDriverWorkedHours)],
    ['إجمالي مستحقات السائقين (ج.م)', String(report.totalDriverWages)],
    ['إجمالي السولار (لتر)', String(report.totalFuelLiters)],
    ['تكلفة السولار (ج.م)', String(report.totalFuelCost)],
    ['تكلفة الزيت والصيانة (ج.م)', String(report.totalOilCost)],
    ['إجمالي المصروفات (ج.م)', String(report.totalExpenses)],
    [],
    ['تفصيل السائقين'],
    ['اسم السائق', 'الحالة', 'نظام المحاسبة', 'الفئة', 'الورديات', 'أيام العمل', 'ساعات السائق', 'إجمالي الأجر (ج.م)'],
    ...report.driverBreakdown.map((row) => [
      row.driver.name,
      row.driver.is_active ? 'نشط' : 'غير نشط',
      row.driver.pay_type === 'daily' ? 'يومية' : 'ساعة',
      String(row.driver.rate),
      String(row.shiftsCount),
      String(row.distinctDaysCount),
      String(row.totalDriverHours),
      String(row.totalWage),
    ]),
    [],
    ['سجل عمل الونش'],
    ['التاريخ', 'الطريقة', 'من', 'إلى', 'المدة (ساعة)', 'ملاحظات'],
    ...report.filteredCraneLogs.map((c) => [
      c.date,
      c.mode === 'timer' ? 'مؤقت مباشر' : c.mode === 'range' ? 'من ساعة لكام' : 'إدخال مباشر',
      c.start_time ?? '-',
      c.end_time ?? '-',
      String(c.duration_hours),
      c.notes,
    ]),
    [],
    ['سجل ورديات الربع نقل'],
    ['التاريخ', 'نوع الوردية', 'السائق', 'من', 'إلى', 'ساعات السيارة', 'ساعات السائق'],
    ...report.filteredTruckShifts.map((s) => [
      s.date,
      s.shift_type === 'evening' ? 'سهرة' : 'نهاري',
      driverNameMap.get(s.driver_id) ?? internalDriverLabel(s.driver_id) ?? 'سائق',
      s.start_time ?? '-',
      s.end_time ?? '-',
      String(s.truck_hours),
      String(s.driver_hours),
    ]),
    [],
    ['سجل السولار'],
    ['التاريخ', 'الكمية (لتر)', 'التكلفة (ج.م)', 'قراءة العداد (كم)', 'معدل الاستهلاك (كم/لتر)', 'ملاحظات'],
    ...report.filteredFuelLogs.map((f) => [
      f.date,
      String(f.liters),
      String(f.cost),
      String(f.odometer),
      fuelEff[f.id]?.kmPerLiter ? String(fuelEff[f.id]!.kmPerLiter) : '-',
      f.notes,
    ]),
    [],
    ['سجل تغيير الزيت'],
    ['التاريخ', 'نوع الزيت', 'تغيير الفلتر', 'العداد الحالي (كم)', 'التغيير القادم (كم)', 'التكلفة (ج.م)'],
    ...report.filteredOilChanges.map((o) => [
      o.date,
      o.oil_type,
      o.filter_changed ? 'نعم' : 'لا',
      String(o.current_km),
      String(o.next_due_km),
      String(o.cost),
    ]),
  ];

  return '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export function downloadCsvReport(report: OperationsReport, drivers: Driver[]): void {
  const csv = buildCsvContent(report, drivers);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `madar-report-${report.dateFrom}-to-${report.dateTo}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function downloadExcelReport(report: OperationsReport, drivers: Driver[]): Promise<void> {
  // Keep the heavy spreadsheet library out of the initial app bundle. The
  // generated chunk is still precached by the service worker for offline use.
  const XLSX = await import('xlsx');
  const driverNameMap = new Map(drivers.map((d) => [d.id, d.name]));
  const { byId: fuelEff } = calculateFuelEfficiency(report.filteredFuelLogs);

  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };

  const summarySheet = XLSX.utils.aoa_to_sheet([
    ['تقرير تشغيل المعدات — مدار المعدات'],
    ['من تاريخ', report.dateFrom],
    ['إلى تاريخ', report.dateTo],
    [],
    ['المؤشر', 'القيمة'],
    ['إجمالي ساعات الونش', report.totalCraneHours],
    ['إجمالي ساعات تشغيل الربع نقل', report.totalTruckOperatingHours],
    ['إجمالي ساعات السائقين', report.totalDriverWorkedHours],
    ['إجمالي مستحقات السائقين (ج.م)', report.totalDriverWages],
    ['إجمالي السولار (لتر)', report.totalFuelLiters],
    ['تكلفة السولار (ج.م)', report.totalFuelCost],
    ['متوسط الاستهلاك (كم/لتر)', report.averageKmPerLiter ?? '-'],
    ['تكلفة الزيت والصيانة (ج.م)', report.totalOilCost],
    ['إجمالي المصروفات (ج.م)', report.totalExpenses],
  ]);

  const driversSheet = XLSX.utils.aoa_to_sheet([
    ['اسم السائق', 'الحالة', 'نظام المحاسبة', 'الفئة', 'الورديات', 'أيام العمل', 'ساعات السائق', 'إجمالي الأجر (ج.م)'],
    ...report.driverBreakdown.map((row) => [
      row.driver.name,
      row.driver.is_active ? 'نشط' : 'غير نشط',
      row.driver.pay_type === 'daily' ? 'يومية' : 'ساعة',
      row.driver.rate,
      row.shiftsCount,
      row.distinctDaysCount,
      row.totalDriverHours,
      row.totalWage,
    ]),
  ]);

  const craneSheet = XLSX.utils.aoa_to_sheet([
    ['التاريخ', 'الطريقة', 'من', 'إلى', 'المدة (ساعة)', 'ملاحظات'],
    ...report.filteredCraneLogs.map((c) => [
      c.date,
      c.mode === 'timer' ? 'مؤقت مباشر' : c.mode === 'range' ? 'من ساعة لكام' : 'إدخال مباشر',
      c.start_time ?? '-',
      c.end_time ?? '-',
      c.duration_hours,
      c.notes,
    ]),
  ]);

  const truckSheet = XLSX.utils.aoa_to_sheet([
    ['التاريخ', 'نوع الوردية', 'السائق', 'من', 'إلى', 'ساعات السيارة', 'ساعات السائق'],
    ...report.filteredTruckShifts.map((s) => [
      s.date,
      s.shift_type === 'evening' ? 'سهرة' : 'نهاري',
      driverNameMap.get(s.driver_id) ?? internalDriverLabel(s.driver_id) ?? 'سائق',
      s.start_time ?? '-',
      s.end_time ?? '-',
      s.truck_hours,
      s.driver_hours,
    ]),
  ]);

  const fuelSheet = XLSX.utils.aoa_to_sheet([
    ['التاريخ', 'الكمية (لتر)', 'التكلفة (ج.م)', 'قراءة العداد (كم)', 'معدل الاستهلاك (كم/لتر)', 'ملاحظات'],
    ...report.filteredFuelLogs.map((f) => [
      f.date,
      f.liters,
      f.cost,
      f.odometer,
      fuelEff[f.id]?.kmPerLiter ?? '-',
      f.notes,
    ]),
  ]);

  const oilSheet = XLSX.utils.aoa_to_sheet([
    ['التاريخ', 'نوع الزيت', 'تغيير الفلتر', 'العداد الحالي (كم)', 'التغيير القادم (كم)', 'التكلفة (ج.م)'],
    ...report.filteredOilChanges.map((o) => [
      o.date,
      o.oil_type,
      o.filter_changed ? 'نعم' : 'لا',
      o.current_km,
      o.next_due_km,
      o.cost,
    ]),
  ]);

  XLSX.utils.book_append_sheet(wb, summarySheet, 'الملخص');
  XLSX.utils.book_append_sheet(wb, driversSheet, 'السائقين');
  XLSX.utils.book_append_sheet(wb, craneSheet, 'الونش');
  XLSX.utils.book_append_sheet(wb, truckSheet, 'الربع نقل');
  XLSX.utils.book_append_sheet(wb, fuelSheet, 'السولار');
  XLSX.utils.book_append_sheet(wb, oilSheet, 'الصيانة والزيت');

  XLSX.writeFile(wb, `madar-report-${report.dateFrom}-to-${report.dateTo}.xlsx`);
}
