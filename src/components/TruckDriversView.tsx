import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  Moon,
  Pencil,
  Plus,
  Sun,
  UserCheck,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import type { Driver, DriverPayType, TruckShift, TruckShiftType } from '../types/fleet';
import { formatCurrencyEGP, formatNumber } from '../utils/calculations';
import {
  INTERNAL_DRIVERS,
  SELF_DRIVER_ID,
  driverDisplayName,
  isDayShift,
  isEveningShift,
  isInternalDriver,
} from '../utils/drivers';
import {
  calculateRangeDurationHours,
  formatArabicDate,
  formatTime12Arabic,
  getLocalDateString,
  parseTime12Arabic,
  type Time12Value,
} from '../utils/time';
import { tapFeedback } from '../utils/haptics';
import { DeleteButton } from './DeleteButton';
import { DriverEditDialog } from './DriverEditDialog';
import { ShiftTimeline } from './ShiftTimeline';
import { Time12Picker } from './Time12Picker';

interface TruckDriversViewProps {
  drivers: Driver[];
  shifts: TruckShift[];
  defaultDriverId: string | null;
  onAddDriver: (driver: Omit<Driver, 'id' | 'created_at' | 'is_synced'>) => void;
  onToggleDriverActive: (id: string) => void;
  onUpdateDriver: (
    id: string,
    updates: Pick<Driver, 'name' | 'phone' | 'pay_type' | 'rate'>
  ) => void;
  onDeleteDriver: (id: string) => void;
  onSetDefaultDriver: (id: string) => void;
  onAddShift: (shift: Omit<TruckShift, 'id' | 'created_at' | 'is_synced'>) => void;
  onUpdateShift: (
    id: string,
    updates: Partial<Omit<TruckShift, 'id' | 'created_at' | 'is_synced'>>
  ) => void;
  onDeleteShift: (id: string) => void;
}

const DAY_START: Time12Value = { hour: 8, minute: 0, period: 'AM' };
const DAY_END: Time12Value = { hour: 4, minute: 0, period: 'PM' };
const EVENING_START: Time12Value = { hour: 4, minute: 0, period: 'PM' };
const EVENING_END: Time12Value = { hour: 12, minute: 0, period: 'AM' };

type Notice = { kind: 'error' | 'success'; text: string } | null;

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('');
}

function startOf(value: Time12Value | null | undefined, fallback: Time12Value): Time12Value {
  return value ?? fallback;
}

export const TruckDriversView: React.FC<TruckDriversViewProps> = ({
  drivers,
  shifts,
  defaultDriverId,
  onAddDriver,
  onToggleDriverActive,
  onUpdateDriver,
  onDeleteDriver,
  onSetDefaultDriver,
  onAddShift,
  onUpdateShift,
  onDeleteShift,
}) => {
  const activeDrivers = drivers.filter((driver) => driver.is_active);
  const [selectedDate, setSelectedDate] = useState<string>(() => getLocalDateString());
  const [notice, setNotice] = useState<Notice>(null);
  const [driverDeleteNotice, setDriverDeleteNotice] = useState<Notice>(null);
  const [editingDriver, setEditingDriver] = useState<Driver | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const dayShift = shifts.find((shift) => shift.date === selectedDate && isDayShift(shift));
  const eveningShift = shifts.find(
    (shift) => shift.date === selectedDate && isEveningShift(shift)
  );

  const defaultDriver =
    drivers.find((driver) => driver.id === defaultDriverId && driver.is_active) ??
    activeDrivers[0] ??
    null;

  const fallbackDriverId = defaultDriver?.id ?? activeDrivers[0]?.id ?? '';

  const [dayStart, setDayStart] = useState<Time12Value>(DAY_START);
  const [dayEnd, setDayEnd] = useState<Time12Value>(DAY_END);
  const [dayDriverId, setDayDriverId] = useState<string>(fallbackDriverId);
  const [eveningStart, setEveningStart] = useState<Time12Value>(EVENING_START);
  const [eveningEnd, setEveningEnd] = useState<Time12Value>(EVENING_END);
  const [eveningDriverId, setEveningDriverId] = useState<string>(
    fallbackDriverId || SELF_DRIVER_ID
  );
  const [eveningOpen, setEveningOpen] = useState<boolean>(Boolean(eveningShift));

  // Populate the day sheet from the saved row, or with the standard 8–4 defaults.
  useEffect(() => {
    setNotice(null);
    if (dayShift) {
      setDayStart(startOf(parseTime12Arabic(dayShift.start_time), DAY_START));
      setDayEnd(startOf(parseTime12Arabic(dayShift.end_time), DAY_END));
      setDayDriverId(dayShift.driver_id);
    } else {
      setDayStart(DAY_START);
      setDayEnd(DAY_END);
      setDayDriverId(fallbackDriverId);
    }
  }, [
    selectedDate,
    dayShift?.id,
    dayShift?.start_time,
    dayShift?.end_time,
    dayShift?.driver_id,
    fallbackDriverId,
  ]);

  // Populate the optional evening sheet.
  useEffect(() => {
    if (eveningShift) {
      setEveningOpen(true);
      setEveningStart(startOf(parseTime12Arabic(eveningShift.start_time), EVENING_START));
      setEveningEnd(startOf(parseTime12Arabic(eveningShift.end_time), EVENING_END));
      setEveningDriverId(eveningShift.driver_id);
    } else {
      setEveningOpen(false);
      setEveningStart(EVENING_START);
      setEveningEnd(EVENING_END);
      setEveningDriverId(fallbackDriverId || SELF_DRIVER_ID);
    }
  }, [
    selectedDate,
    eveningShift?.id,
    eveningShift?.start_time,
    eveningShift?.end_time,
    eveningShift?.driver_id,
    fallbackDriverId,
  ]);

  const dayDuration = calculateRangeDurationHours(dayStart, dayEnd);
  const eveningDuration = calculateRangeDurationHours(eveningStart, eveningEnd);

  const dayDriverOptions = useMemo(() => {
    const options = activeDrivers.map((driver) => ({ id: driver.id, name: driver.name }));
    if (dayDriverId && !options.some((option) => option.id === dayDriverId) && !isInternalDriver(dayDriverId)) {
      const existing = drivers.find((driver) => driver.id === dayDriverId);
      if (existing) options.push({ id: existing.id, name: `${existing.name} (غير نشط)` });
    }
    return options;
  }, [activeDrivers, dayDriverId, drivers]);

  const eveningDriverOptions = useMemo(() => {
    const options = activeDrivers.map((driver) => ({ id: driver.id, name: driver.name }));
    if (
      eveningDriverId &&
      !options.some((option) => option.id === eveningDriverId) &&
      !isInternalDriver(eveningDriverId)
    ) {
      const existing = drivers.find((driver) => driver.id === eveningDriverId);
      if (existing) options.push({ id: existing.id, name: `${existing.name} (غير نشط)` });
    }
    for (const internal of INTERNAL_DRIVERS) {
      options.push({ id: internal.id, name: `${internal.label} (بدون أجر)` });
    }
    return options;
  }, [activeDrivers, drivers, eveningDriverId]);

  const otherShiftHours = (excludedId?: string) =>
    shifts
      .filter((shift) => shift.date === selectedDate && shift.id !== excludedId)
      .reduce((sum, shift) => sum + shift.truck_hours, 0);

  const validateShift = (
    driverId: string,
    duration: number,
    excludedId?: string
  ): number | null => {
    if (!driverId) {
      setNotice({ kind: 'error', text: 'اختر السائق أولاً.' });
      return null;
    }
    if (!Number.isFinite(duration) || duration <= 0) {
      setNotice({ kind: 'error', text: 'وقت الانتهاء يجب أن يختلف عن وقت البدء.' });
      return null;
    }
    if (duration > 24) {
      setNotice({ kind: 'error', text: 'مدة الوردية يجب ألا تتجاوز 24 ساعة.' });
      return null;
    }
    if (otherShiftHours(excludedId) + duration > 24) {
      setNotice({
        kind: 'error',
        text: `ساعات السيارة لهذا اليوم ستتجاوز 24 ساعة. المسجل في الوردية الأخرى ${formatNumber(
          otherShiftHours(excludedId)
        )} ساعة.`,
      });
      return null;
    }
    return duration;
  };

  const saveDayShift = (event: React.FormEvent) => {
    event.preventDefault();
    const duration = validateShift(dayDriverId, dayDuration, dayShift?.id);
    if (duration === null) return;

    const payload = {
      date: selectedDate,
      shift_type: 'day' as TruckShiftType,
      driver_id: dayDriverId,
      start_time: formatTime12Arabic(dayStart),
      end_time: formatTime12Arabic(dayEnd),
      truck_hours: Math.round(duration * 100) / 100,
      driver_hours: Math.round(duration * 100) / 100,
    };

    if (dayShift) {
      onUpdateShift(dayShift.id, payload);
    } else {
      onAddShift(payload);
    }
    tapFeedback(12);
    setNotice({ kind: 'success', text: 'تم حفظ الوردية النهارية.' });
  };

  const saveEveningShift = (event: React.FormEvent) => {
    event.preventDefault();
    const duration = validateShift(eveningDriverId, eveningDuration, eveningShift?.id);
    if (duration === null) return;

    const payload = {
      date: selectedDate,
      shift_type: 'evening' as TruckShiftType,
      driver_id: eveningDriverId,
      start_time: formatTime12Arabic(eveningStart),
      end_time: formatTime12Arabic(eveningEnd),
      truck_hours: Math.round(duration * 100) / 100,
      driver_hours: Math.round(duration * 100) / 100,
    };

    if (eveningShift) {
      onUpdateShift(eveningShift.id, payload);
    } else {
      onAddShift(payload);
    }
    tapFeedback(12);
    setNotice({ kind: 'success', text: 'تم حفظ السهرة.' });
    setEveningOpen(true);
  };

  const addDefaultDayShift = () => {
    if (!fallbackDriverId) {
      setNotice({ kind: 'error', text: 'أضف سائقاً نشطاً أولاً.' });
      return;
    }
    onAddShift({
      date: selectedDate,
      shift_type: 'day',
      driver_id: fallbackDriverId,
      start_time: formatTime12Arabic(DAY_START),
      end_time: formatTime12Arabic(DAY_END),
      truck_hours: 8,
      driver_hours: 8,
    });
    tapFeedback(12);
    setNotice({ kind: 'success', text: 'تم إنشاء وردية نهارية من 8 ص إلى 4 م.' });
  };

  // Driver form
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [payType, setPayType] = useState<DriverPayType>('daily');
  const [rate, setRate] = useState('450');
  const [driverError, setDriverError] = useState('');
  const [driverFeedback, setDriverFeedback] = useState('');

  const handleSaveDriver = (event: React.FormEvent) => {
    event.preventDefault();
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
    tapFeedback(12);
    setDriverName('');
    setDriverPhone('');
    setDriverError('');
    setDriverFeedback(`تمت إضافة ${trimmedName}`);
    window.setTimeout(() => setDriverFeedback(''), 3200);
  };

  const handleDeleteDriverRequest = (driver: Driver) => {
    const shiftCount = shifts.filter((shift) => shift.driver_id === driver.id).length;
    if (shiftCount > 0) {
      const shiftLabel =
        shiftCount === 1
          ? 'وردية واحدة مسجلة'
          : shiftCount === 2
            ? 'ورديتين مسجلتين'
            : `${formatNumber(shiftCount)} ورديات مسجلة`;
      setDriverDeleteNotice({
        kind: 'error',
        text: `لا يمكن حذف ${driver.name} لأن له ${shiftLabel}. أوقفه بدلاً من ذلك للحفاظ على تقارير القبض.`,
      });
      return;
    }
    onDeleteDriver(driver.id);
    tapFeedback(12);
    setDriverDeleteNotice({
      kind: 'success',
      text: `تم حذف السائق ${driver.name}.`,
    });
  };

  const sortedShifts = [...shifts].sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      (isDayShift(a) === isDayShift(b) ? 0 : isDayShift(a) ? -1 : 1) ||
      b.created_at.localeCompare(a.created_at)
  );

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1 className="page-head__title">الربع نقل والسائقون</h1>
          <p className="page-head__sub">
            وردية نهارية تلقائية من 8 ص إلى 4 م، وسهرة اختيارية بوقت حر. ساعات السيارة والسائق لكل وردية.
          </p>
        </div>
        <div className="page-head__aside">
          <span>{activeDrivers.length} نشط</span>
        </div>
      </div>

      <div className="split">
        <section className="panel panel--accent" aria-labelledby="daily-truck-title">
          <div className="panel__head">
            <div>
              <h2 id="daily-truck-title" className="panel__title">
                ورقة اليوم
              </h2>
              <p className="panel__sub">اليومية تُسجل تلقائياً مرة واحدة كل يوم.</p>
            </div>
            <span className="panel__meta">{formatArabicDate(selectedDate)}</span>
          </div>

          <div className="panel__body">
            <div className="form-stack">
              <div className="form-grid">
                <div className="field">
                  <label htmlFor="truck-day-date" className="field__label">
                    تاريخ الوردية
                  </label>
                  <input
                    id="truck-day-date"
                    type="date"
                    value={selectedDate}
                    onChange={(event) => setSelectedDate(event.target.value)}
                    className="input"
                  />
                </div>

                <div className="field">
                  <label htmlFor="truck-default-driver" className="field__label">
                    السائق الأساسي
                  </label>
                  <select
                    id="truck-default-driver"
                    value={defaultDriver?.id ?? ''}
                    onChange={(event) => {
                      onSetDefaultDriver(event.target.value);
                      tapFeedback();
                    }}
                    disabled={activeDrivers.length === 0}
                    className="select"
                  >
                    {activeDrivers.length === 0 ? (
                      <option value="">لا يوجد سائقون نشطون</option>
                    ) : (
                      activeDrivers.map((driver) => (
                        <option key={driver.id} value={driver.id}>
                          {driver.name}
                        </option>
                      ))
                    )}
                  </select>
                  <span className="field__hint">
                    يُستخدم لليوميات القادمة. غيّر سائق اليوم من الأسفل.
                  </span>
                </div>
              </div>

              <ShiftTimeline
                date={selectedDate}
                dayShift={dayShift}
                eveningShift={eveningShift}
                isToday={selectedDate === getLocalDateString()}
                now={now}
              />

              <div className="shift-block shift-block--day">
                <div className="shift-block__head">
                  <span className="shift-block__title">
                    <Sun aria-hidden="true" />
                    الوردية النهارية
                  </span>
                  <span className="shift-block__meta">8 ص إلى 4 م · تلقائي</span>
                </div>

                {dayShift ? (
                  <form onSubmit={saveDayShift} className="form-stack">
                    <div className="form-grid">
                      <Time12Picker
                        idPrefix="truck-day-start"
                        label="من"
                        value={dayStart}
                        onChange={setDayStart}
                      />
                      <Time12Picker
                        idPrefix="truck-day-end"
                        label="إلى"
                        value={dayEnd}
                        onChange={setDayEnd}
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="truck-day-driver" className="field__label">
                        سائق اليوم
                      </label>
                      <select
                        id="truck-day-driver"
                        value={dayDriverId}
                        onChange={(event) => setDayDriverId(event.target.value)}
                        disabled={dayDriverOptions.length === 0}
                        className="select"
                      >
                        {dayDriverOptions.map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="notice notice--info">
                      <span>
                        المدة: <strong className="mono">{formatNumber(dayDuration)}</strong> ساعة
                        {dayDuration > 0 && dayDuration !== 8
                          ? ' · تم تعديل نهاية اليوم عن المعتاد'
                          : ''}
                      </span>
                    </div>

                    <div className="btn-row">
                      <button type="submit" className="btn btn--primary">
                        <UserCheck aria-hidden="true" />
                        <span>حفظ الوردية</span>
                      </button>
                      <DeleteButton
                        label={`الوردية النهارية بتاريخ ${selectedDate}`}
                        onConfirm={() => onDeleteShift(dayShift.id)}
                      />
                    </div>
                  </form>
                ) : (
                  <div className="empty-callout">
                    <strong>لا توجد وردية نهارية مسجلة لهذا اليوم</strong>
                    أضف الوردية القياسية من 8 ص إلى 4 م ثم عدّلها لو خرجت مبكراً.
                    <div className="btn-row justify-center mt-3">
                      <button
                        type="button"
                        onClick={addDefaultDayShift}
                        disabled={!fallbackDriverId}
                        className="btn btn--primary"
                      >
                        <Plus aria-hidden="true" />
                        <span>إضافة الوردية النهارية</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="shift-block shift-block--evening">
                <div className="shift-block__head">
                  <span className="shift-block__title">
                    <Moon aria-hidden="true" />
                    السهرة
                  </span>
                  <span className="shift-block__meta">
                    {eveningShift ? 'مسجلة' : 'اختيارية'}
                  </span>
                </div>

                {eveningOpen || eveningShift ? (
                  <form onSubmit={saveEveningShift} className="form-stack">
                    <div className="form-grid">
                      <Time12Picker
                        idPrefix="truck-evening-start"
                        label="من"
                        value={eveningStart}
                        onChange={setEveningStart}
                      />
                      <Time12Picker
                        idPrefix="truck-evening-end"
                        label="إلى"
                        value={eveningEnd}
                        onChange={setEveningEnd}
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="truck-evening-driver" className="field__label">
                        سائق السهرة
                      </label>
                      <select
                        id="truck-evening-driver"
                        value={eveningDriverId}
                        onChange={(event) => setEveningDriverId(event.target.value)}
                        className="select"
                      >
                        {eveningDriverOptions.map((option) => (
                          <option key={option.id} value={option.id}>
                            {option.name}
                          </option>
                        ))}
                      </select>
                      <span className="field__hint">
                        اختر «أنا» أو «والدي» إذا لم يكن السائق هو من يقود السهرة.
                      </span>
                    </div>

                    <div className="notice notice--info">
                      <span>
                        المدة: <strong className="mono">{formatNumber(eveningDuration)}</strong> ساعة
                        {eveningDuration > 0 && eveningDuration !== 8 ? ' · مدة مخصصة' : ''}
                      </span>
                    </div>

                    <div className="btn-row">
                      <button type="submit" className="btn btn--primary">
                        <UserCheck aria-hidden="true" />
                        <span>حفظ السهرة</span>
                      </button>
                      {eveningShift ? (
                        <DeleteButton
                          label={`سهرة ${selectedDate}`}
                          onConfirm={() => onDeleteShift(eveningShift.id)}
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setEveningOpen(false)}
                          className="btn btn--outline"
                        >
                          إلغاء
                        </button>
                      )}
                    </div>
                  </form>
                ) : (
                  <div className="empty-callout">
                    <strong>لا توجد سهرة لهذا اليوم</strong>
                    أضف سهرة بوقت حر، مثلاً 4 م — 12 ص أو 5 م — 12 ص.
                    <div className="btn-row justify-center mt-3">
                      <button
                        type="button"
                        onClick={() => setEveningOpen(true)}
                        className="btn btn--evening"
                      >
                        <Plus aria-hidden="true" />
                        <span>إضافة سهرة</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {notice && (
                <p
                  role={notice.kind === 'error' ? 'alert' : 'status'}
                  className={`notice notice--${notice.kind === 'error' ? 'error' : 'success'}`}
                >
                  {notice.text}
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="panel" aria-labelledby="drivers-title">
          <div className="panel__head">
            <div>
              <h2 id="drivers-title" className="panel__title">
                السائقون
              </h2>
              <p className="panel__sub">السائق غير النشط يظل في التقارير التاريخية.</p>
            </div>
            <span className="panel__meta">
              {activeDrivers.length} / {drivers.length}
            </span>
          </div>

          <div className="panel__body">
            <details className="driver-add">
              <summary className="driver-add__summary">
                <span className="flex items-center gap-2">
                  <UserPlus aria-hidden="true" />
                  إضافة سائق جديد
                </span>
                <ChevronDown aria-hidden="true" />
              </summary>
              <div className="driver-add__body">
                <form onSubmit={handleSaveDriver} className="form-stack pt-3">
                  <div className="form-grid">
                    <div className="field">
                      <label htmlFor="new-driver-name" className="field__label">
                        الاسم
                      </label>
                      <input
                        id="new-driver-name"
                        type="text"
                        autoComplete="name"
                        placeholder="الاسم الثلاثي"
                        value={driverName}
                        onChange={(event) => setDriverName(event.target.value)}
                        className="input"
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="new-driver-phone" className="field__label">
                        رقم الهاتف
                      </label>
                      <input
                        id="new-driver-phone"
                        type="tel"
                        dir="ltr"
                        inputMode="tel"
                        autoComplete="tel"
                        placeholder="010..."
                        value={driverPhone}
                        onChange={(event) => setDriverPhone(event.target.value)}
                        className="input input--mono"
                        style={{ textAlign: 'left' }}
                      />
                    </div>

                    <div className="field">
                      <label htmlFor="new-driver-paytype" className="field__label">
                        نظام الأجر
                      </label>
                      <select
                        id="new-driver-paytype"
                        value={payType}
                        onChange={(event) => {
                          const next = event.target.value as DriverPayType;
                          setPayType(next);
                          setRate(next === 'daily' ? '450' : '65');
                        }}
                        className="select"
                      >
                        <option value="daily">يومية</option>
                        <option value="hourly">بالساعة</option>
                      </select>
                    </div>

                    <div className="field">
                      <label htmlFor="new-driver-rate" className="field__label">
                        قيمة الأجر (ج.م)
                      </label>
                      <input
                        id="new-driver-rate"
                        type="number"
                        inputMode="decimal"
                        min="1"
                        step="1"
                        value={rate}
                        onChange={(event) => setRate(event.target.value)}
                        className="input input--mono"
                      />
                    </div>
                  </div>

                  <button type="submit" className="btn btn--secondary btn--block">
                    <UserPlus aria-hidden="true" />
                    <span>إضافة السائق</span>
                  </button>

                  {driverError && (
                    <p role="alert" className="notice notice--error">
                      {driverError}
                    </p>
                  )}
                  {driverFeedback && (
                    <p role="status" className="notice notice--success">
                      {driverFeedback}
                    </p>
                  )}
                </form>
              </div>
            </details>

            {drivers.length === 0 ? (
              <div className="ledger__empty mt-3">
                <strong>لا يوجد سائقون</strong>
                أضف أول سائق من النموذج أعلاه.
              </div>
            ) : (
              <>
                <p className="driver-delete-hint">
                  للحذف اضغط أيقونة سلة المهملات مرتين. السائق الذي له ورديات سابقة لا يُحذف،
                  أوقفه للحفاظ على تقارير القبض.
                </p>
                <ul data-testid="drivers-list" className="driver-list">
                  {drivers.map((driver) => (
                    <li
                      key={driver.id}
                      className={`driver-row ${driver.is_active ? '' : 'driver-row--inactive'}`}
                    >
                      <span className="driver-avatar" aria-hidden="true">
                        {initials(driver.name)}
                      </span>
                      <div className="driver-row__main">
                        <div className="driver-row__name">
                          <span>{driver.name}</span>
                          <span
                            className={`driver-status ${
                              driver.is_active ? 'driver-status--active' : 'driver-status--inactive'
                            }`}
                          >
                            {driver.is_active ? 'نشط' : 'غير نشط'}
                          </span>
                        </div>
                        <div className="driver-row__meta">
                          <span>
                            {formatCurrencyEGP(driver.rate)} /{' '}
                            {driver.pay_type === 'daily' ? 'يومية' : 'ساعة'}
                          </span>
                          {driver.phone && (
                            <span dir="ltr" className="mono">
                              {driver.phone}
                            </span>
                          )}
                          {driver.id === defaultDriver?.id && (
                            <span style={{ color: 'var(--orange)', fontWeight: 600 }}>أساسي</span>
                          )}
                        </div>
                      </div>
                      <div className="driver-row__actions">
                        <button
                          type="button"
                          onClick={() => setEditingDriver(driver)}
                          className="icon-btn"
                          aria-label={`تعديل بيانات السائق ${driver.name}`}
                          title="تعديل بيانات السائق"
                        >
                          <Pencil aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleDriverActive(driver.id)}
                          aria-pressed={driver.is_active}
                          aria-label={
                            driver.is_active
                              ? `إيقاف السائق ${driver.name}`
                              : `تفعيل السائق ${driver.name}`
                          }
                          className={`driver-toggle ${driver.is_active ? 'driver-toggle--on' : ''}`}
                        >
                          {driver.is_active ? (
                            <span className="inline-flex items-center gap-1">
                              <UserMinus size={12} aria-hidden="true" />
                              إيقاف
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1">
                              <UserCheck size={12} aria-hidden="true" />
                              تفعيل
                            </span>
                          )}
                        </button>
                        <DeleteButton
                          label={`السائق ${driver.name}`}
                          onConfirm={() => handleDeleteDriverRequest(driver)}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
                {driverDeleteNotice && (
                  <p
                    role={driverDeleteNotice.kind === 'error' ? 'alert' : 'status'}
                    className={`notice notice--${driverDeleteNotice.kind === 'error' ? 'error' : 'success'}`}
                  >
                    {driverDeleteNotice.text}
                  </p>
                )}
              </>
            )}
          </div>
        </section>
      </div>

      <section className="panel" aria-labelledby="shift-log-title">
        <div className="panel__head">
          <div>
            <h2 id="shift-log-title" className="panel__title">
              سجل ورديات الربع نقل
            </h2>
            <p className="panel__sub">النهاري والسهرات، بوقت وسائق لكل وردية.</p>
          </div>
          <span className="panel__meta">{sortedShifts.length} وردية</span>
        </div>

        <div className="panel__body">
          {sortedShifts.length === 0 ? (
            <div className="ledger__empty">
              <strong>لا توجد ورديات مسجلة</strong>
              ستظهر الوردية النهارية تلقائياً عند فتح التطبيق في يوم جديد.
            </div>
          ) : (
            <div className="shift-list">
              {sortedShifts.map((shift) => (
                <div key={shift.id} className="shift-row">
                  <div className="shift-row__top">
                    <div className="min-w-0">
                      <div className="shift-row__driver">
                        {driverDisplayName(shift.driver_id, drivers)}
                        <span className="mode-label" style={{ marginInlineStart: 6 }}>
                          {shift.shift_type === 'evening' ? 'سهرة' : 'نهاري'}
                        </span>
                        {isInternalDriver(shift.driver_id) && (
                          <span
                            className="mr-1 text-[11px] font-normal"
                            style={{ color: 'var(--muted)' }}
                          >
                            بدون أجر
                          </span>
                        )}
                      </div>
                      <div className="shift-row__meta">
                        {formatArabicDate(shift.date)}
                        {shift.start_time && shift.end_time
                          ? ` · ${shift.start_time} ← ${shift.end_time}`
                          : ''}
                      </div>
                    </div>
                    <DeleteButton
                      label={`وردية ${driverDisplayName(shift.driver_id, drivers)} بتاريخ ${shift.date}`}
                      onConfirm={() => onDeleteShift(shift.id)}
                    />
                  </div>

                  <div className="shift-row__hours">
                    <div className="shift-hour">
                      <span className="shift-hour__label">ساعات السيارة</span>
                      <span className="shift-hour__value">{formatNumber(shift.truck_hours)} س</span>
                    </div>
                    <div className="shift-hour">
                      <span className="shift-hour__label">ساعات السائق</span>
                      <span className="shift-hour__value">{formatNumber(shift.driver_hours)} س</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {editingDriver && (
        <DriverEditDialog
          driver={editingDriver}
          onClose={() => setEditingDriver(null)}
          onSave={(id, updates) => {
            onUpdateDriver(id, updates);
            setDriverDeleteNotice({
              kind: 'success',
              text: `تم تحديث بيانات السائق ${updates.name}.`,
            });
          }}
        />
      )}
    </div>
  );
};
