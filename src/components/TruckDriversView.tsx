import React, { useState } from 'react';
import { Plus, Trash2, UserCheck, UserMinus, UserPlus, Truck } from 'lucide-react';
import type { Driver, DriverPayType, TruckShift } from '../types/fleet';
import { formatCurrencyEGP, formatNumber } from '../utils/calculations';
import { formatArabicDate, getLocalDateString } from '../utils/time';

interface TruckDriversViewProps {
  drivers: Driver[];
  shifts: TruckShift[];
  onAddDriver: (driver: Omit<Driver, 'id' | 'created_at' | 'is_synced'>) => void;
  onToggleDriverActive: (id: string) => void;
  onAddShift: (shift: Omit<TruckShift, 'id' | 'created_at' | 'is_synced'>) => void;
  onDeleteShift: (id: string) => void;
}

export const TruckDriversView: React.FC<TruckDriversViewProps> = ({
  drivers,
  shifts,
  onAddDriver,
  onToggleDriverActive,
  onAddShift,
  onDeleteShift,
}) => {
  const activeDrivers = drivers.filter((d) => d.is_active);
  const driverMap = new Map(drivers.map((d) => [d.id, d]));

  // Shift form state
  const [shiftDate, setShiftDate] = useState<string>(() => getLocalDateString());
  const [selectedDriverId, setSelectedDriverId] = useState<string>(() => activeDrivers[0]?.id ?? '');
  const [truckHours, setTruckHours] = useState<string>('8');
  const [driverHours, setDriverHours] = useState<string>('8');
  const [shiftNotes, setShiftNotes] = useState<string>('');
  const [shiftError, setShiftError] = useState<string>('');
  const [shiftFeedback, setShiftFeedback] = useState<string>('');

  // Driver form state
  const [driverName, setDriverName] = useState<string>('');
  const [driverPhone, setDriverPhone] = useState<string>('');
  const [payType, setPayType] = useState<DriverPayType>('daily');
  const [rate, setRate] = useState<string>('450');
  const [driverError, setDriverError] = useState<string>('');
  const [driverFeedback, setDriverFeedback] = useState<string>('');

  const effectiveDriverId = activeDrivers.some((d) => d.id === selectedDriverId)
    ? selectedDriverId
    : activeDrivers[0]?.id ?? '';

  const shiftsOnSelectedDate = shifts.filter((s) => s.date === shiftDate);
  const existingTruckHoursOnDate = shiftsOnSelectedDate.reduce((sum, s) => sum + s.truck_hours, 0);

  const handleSaveShift = (e: React.FormEvent) => {
    e.preventDefault();
    if (!effectiveDriverId) {
      setShiftError('يجب اختيار سائق نشط أولاً.');
      return;
    }
    const parsedTruck = Number(truckHours);
    const parsedDriver = Number(driverHours);
    if (!Number.isFinite(parsedTruck) || parsedTruck < 0 || parsedTruck > 24) {
      setShiftError('أدخل ساعات تشغيل سيارة صحيحة بين 0 و 24.');
      return;
    }
    if (!Number.isFinite(parsedDriver) || parsedDriver <= 0 || parsedDriver > 24) {
      setShiftError('أدخل ساعات عمل سائق صحيحة أكبر من 0 وحتى 24.');
      return;
    }
    onAddShift({
      date: shiftDate,
      driver_id: effectiveDriverId,
      truck_hours: Math.round(parsedTruck * 100) / 100,
      driver_hours: Math.round(parsedDriver * 100) / 100,
      notes: shiftNotes.trim(),
    });
    setShiftNotes('');
    setShiftError('');
    setShiftFeedback('تم تسجيل وردية الربع نقل بنجاح');
    window.setTimeout(() => setShiftFeedback(''), 3000);
  };

  const handleSaveDriver = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = driverName.trim();
    const parsedRate = Number(rate);
    if (trimmedName.length < 2) {
      setDriverError('أدخل اسم السائق بالكامل.');
      return;
    }
    if (!Number.isFinite(parsedRate) || parsedRate <= 0) {
      setDriverError('أدخل قيمة أجر صحيحة أكبر من 0.');
      return;
    }
    onAddDriver({
      name: trimmedName,
      phone: driverPhone.trim(),
      pay_type: payType,
      rate: Math.round(parsedRate * 100) / 100,
      is_active: true,
    });
    setDriverName('');
    setDriverPhone('');
    setDriverError('');
    setDriverFeedback(`تمت إضافة السائق "${trimmedName}" إلى القائمة النشطة`);
    window.setTimeout(() => setDriverFeedback(''), 3000);
  };

  const sortedShifts = [...shifts].sort(
    (a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Daily Truck Shift Form */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">ورديات الربع نقل</h1>
              <p className="mt-0.5 text-sm text-slate-500">
                فصل تام بين ساعات السيارة وساعات السائقين عند تبديل الورديات
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Truck className="h-5 w-5" aria-hidden="true" />
            </div>
          </div>

          <form onSubmit={handleSaveShift} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="shift-date" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  التاريخ
                </label>
                <input
                  id="shift-date"
                  type="date"
                  value={shiftDate}
                  onChange={(e) => setShiftDate(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>

              <div>
                <label htmlFor="shift-driver" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  السائق (النشطين فقط)
                </label>
                <select
                  id="shift-driver"
                  value={effectiveDriverId}
                  onChange={(e) => setSelectedDriverId(e.target.value)}
                  disabled={activeDrivers.length === 0}
                  className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-900 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30 disabled:bg-slate-100"
                >
                  {activeDrivers.length === 0 ? (
                    <option value="">لا يوجد سائقون نشطون</option>
                  ) : (
                    activeDrivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.pay_type === 'daily' ? `${d.rate} ج.م/يومية` : `${d.rate} ج.م/ساعة`})
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {existingTruckHoursOnDate > 0 && (
              <div className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-medium text-amber-950">
                  مسجل بالفعل <strong className="font-bold"><span className="font-mono tabular-nums">{formatNumber(existingTruckHoursOnDate)}</span> ساعة</strong> تشغيل للسيارة في هذا اليوم. للورديات المشتركة يمكنك تسجيل ساعات السيارة <strong className="font-mono">0</strong> وحفظ ساعات السائق فقط.
                </p>
                <button
                  type="button"
                  onClick={() => setTruckHours('0')}
                  className="min-h-[38px] shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-amber-400 hover:bg-slate-800 whitespace-nowrap"
                >
                  ضبط ساعات السيارة على 0
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="truck-hours" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  ساعات تشغيل السيارة (الربع نقل)
                </label>
                <input
                  id="truck-hours"
                  type="number"
                  step="0.25"
                  min="0"
                  max="24"
                  value={truckHours}
                  onChange={(e) => setTruckHours(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 font-mono text-lg font-bold text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="driver-hours" className="block text-sm font-semibold text-slate-700">
                    ساعات عمل السائق
                  </label>
                  <button
                    type="button"
                    onClick={() => setDriverHours(truckHours)}
                    className="text-xs font-semibold text-amber-700 hover:underline"
                  >
                    مطابقة لساعات السيارة
                  </button>
                </div>
                <input
                  id="driver-hours"
                  type="number"
                  step="0.25"
                  min="0.25"
                  max="24"
                  value={driverHours}
                  onChange={(e) => setDriverHours(e.target.value)}
                  className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-4 font-mono text-lg font-bold text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>
            </div>

            <div>
              <label htmlFor="shift-notes" className="mb-1.5 block text-sm font-semibold text-slate-700">
                ملاحظات الوردية / خط السير
              </label>
              <input
                id="shift-notes"
                type="text"
                placeholder="مثال: نقل مهمات من المخزن للموقع"
                value={shiftNotes}
                onChange={(e) => setShiftNotes(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
              />
            </div>

            <button
              type="submit"
              disabled={activeDrivers.length === 0}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-base font-bold text-amber-400 transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span>حفظ وردية الربع نقل</span>
            </button>

            {shiftError && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
                {shiftError}
              </p>
            )}
            {shiftFeedback && (
              <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
                {shiftFeedback}
              </p>
            )}
          </form>
        </section>

        {/* Driver Management Panel */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">إدارة السائقين</h2>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {activeDrivers.length} نشط من {drivers.length}
            </span>
          </div>

          <form onSubmit={handleSaveDriver} className="mb-5 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-800">
              <UserPlus className="h-4 w-4 text-amber-600" aria-hidden="true" />
              <span>إضافة سائق جديد</span>
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="new-driver-name" className="mb-1 block text-xs font-semibold text-slate-700">
                  الاسم
                </label>
                <input
                  id="new-driver-name"
                  type="text"
                  placeholder="الاسم الثلاثي"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="new-driver-phone" className="mb-1 block text-xs font-semibold text-slate-700">
                  رقم الهاتف
                </label>
                <input
                  id="new-driver-phone"
                  type="tel"
                  dir="ltr"
                  placeholder="010..."
                  value={driverPhone}
                  onChange={(e) => setDriverPhone(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-right font-mono text-sm text-slate-900 focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="new-driver-paytype" className="mb-1 block text-xs font-semibold text-slate-700">
                  نظام المحاسبة
                </label>
                <select
                  id="new-driver-paytype"
                  value={payType}
                  onChange={(e) => {
                    const next = e.target.value as DriverPayType;
                    setPayType(next);
                    setRate(next === 'daily' ? '450' : '65');
                  }}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-amber-500 focus:outline-none"
                >
                  <option value="daily">يومية</option>
                  <option value="hourly">بالساعة</option>
                </select>
              </div>

              <div>
                <label htmlFor="new-driver-rate" className="mb-1 block text-xs font-semibold text-slate-700">
                  قيمة الأجر (ج.م)
                </label>
                <input
                  id="new-driver-rate"
                  type="number"
                  min="1"
                  step="1"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm font-bold text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="min-h-[44px] w-full rounded-lg bg-amber-500 px-4 py-2 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-400"
            >
              إضافة السائق
            </button>

            {driverError && (
              <p role="alert" className="text-xs font-semibold text-red-700">
                {driverError}
              </p>
            )}
            {driverFeedback && (
              <p role="status" className="text-xs font-semibold text-emerald-800">
                {driverFeedback}
              </p>
            )}
          </form>

          {/* Drivers List */}
          <ul data-testid="drivers-list" className="divide-y divide-slate-100">
            {drivers.map((driver) => (
              <li key={driver.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2">
                    <span className={`text-sm font-bold ${driver.is_active ? 'text-slate-900' : 'text-slate-400 line-through'}`}>
                      {driver.name}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      · {driver.is_active ? 'نشط' : 'غير نشط'}
                    </span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 tabular-nums">
                    <span>
                      {formatCurrencyEGP(driver.rate)} / {driver.pay_type === 'daily' ? 'يومية' : 'ساعة'}
                    </span>
                    {driver.phone && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span dir="ltr" className="font-mono">{driver.phone}</span>
                      </>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleDriverActive(driver.id)}
                  aria-pressed={driver.is_active}
                  aria-label={driver.is_active ? `إيقاف السائق ${driver.name}` : `تفعيل السائق ${driver.name}`}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                    driver.is_active
                      ? 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-red-50 hover:border-red-200 hover:text-red-700'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  }`}
                >
                  {driver.is_active ? (
                    <>
                      <UserMinus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>إيقاف</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>تفعيل</span>
                    </>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Truck Shifts Log */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">سجل ورديات الربع نقل</h2>
          <span className="text-xs font-medium text-slate-500 tabular-nums">
            {sortedShifts.length} وردية
          </span>
        </div>

        {sortedShifts.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            لا توجد ورديات مسجلة بعد.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-right text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                  <th className="pb-2.5 pl-3">التاريخ</th>
                  <th className="pb-2.5 pl-3">السائق</th>
                  <th className="pb-2.5 pl-3">ساعات السيارة</th>
                  <th className="pb-2.5 pl-3">ساعات السائق</th>
                  <th className="pb-2.5 pl-3">ملاحظات</th>
                  <th className="pb-2.5 text-left">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedShifts.map((shift) => {
                  const drv = driverMap.get(shift.driver_id);
                  return (
                    <tr key={shift.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pl-3 text-xs font-medium text-slate-600 whitespace-nowrap">
                        {formatArabicDate(shift.date)}
                      </td>
                      <td className="py-3 pl-3 font-semibold text-slate-900 whitespace-nowrap">
                        {drv ? drv.name : 'سائق محذوف'}
                        {drv && !drv.is_active && (
                          <span className="mr-1.5 text-xs font-normal text-slate-400">(سابق)</span>
                        )}
                      </td>
                      <td className="py-3 pl-3 font-bold text-slate-900 whitespace-nowrap">
                        <span className="font-mono tabular-nums">{formatNumber(shift.truck_hours)}</span> س
                      </td>
                      <td className="py-3 pl-3 font-bold text-amber-700 whitespace-nowrap">
                        <span className="font-mono tabular-nums">{formatNumber(shift.driver_hours)}</span> س
                      </td>
                      <td className="py-3 pl-3 text-xs text-slate-600">
                        {shift.notes || '—'}
                      </td>
                      <td className="py-3 text-left">
                        <button
                          type="button"
                          onClick={() => onDeleteShift(shift.id)}
                          aria-label={`حذف وردية ${drv?.name ?? 'السائق'} بتاريخ ${shift.date}`}
                          className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
