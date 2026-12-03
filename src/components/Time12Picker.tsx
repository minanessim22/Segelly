import React from 'react';
import type { Period12, Time12Value } from '../utils/time';
import { pad2 } from '../utils/time';

interface Time12PickerProps {
  idPrefix: string;
  label: string;
  value: Time12Value;
  onChange: (next: Time12Value) => void;
}

const HOURS_12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => i);

export const Time12Picker: React.FC<Time12PickerProps> = ({
  idPrefix,
  label,
  value,
  onChange,
}) => {
  const setPeriod = (period: Period12) => onChange({ ...value, period });

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="mb-2.5 flex items-center justify-between">
        <span className="text-sm font-semibold text-slate-800">{label}</span>
        <span className="text-sm font-bold text-slate-900">
          <span className="font-mono tabular-nums" dir="ltr">
            {pad2(value.hour)}:{pad2(value.minute)}
          </span>{' '}
          {value.period === 'AM' ? 'ص' : 'م'}
        </span>
      </div>

      <div className="grid grid-cols-12 items-center gap-2">
        {/* Minute & Hour (LTR visually so HH : MM reads naturally) */}
        <div className="col-span-7 grid grid-cols-2 gap-2" dir="ltr">
          <div>
            <label htmlFor={`${idPrefix}-hour`} className="mb-1 block text-xs font-medium text-slate-600 text-right">
              الساعة
            </label>
            <select
              id={`${idPrefix}-hour`}
              aria-label={`${label} - الساعة`}
              value={value.hour}
              onChange={(e) => onChange({ ...value, hour: Number(e.target.value) })}
              className="min-h-[46px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-center font-mono text-base font-semibold text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
            >
              {HOURS_12.map((h) => (
                <option key={h} value={h}>
                  {pad2(h)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor={`${idPrefix}-minute`} className="mb-1 block text-xs font-medium text-slate-600 text-right">
              الدقيقة
            </label>
            <select
              id={`${idPrefix}-minute`}
              aria-label={`${label} - الدقيقة`}
              value={value.minute}
              onChange={(e) => onChange({ ...value, minute: Number(e.target.value) })}
              className="min-h-[46px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-center font-mono text-base font-semibold text-slate-900 tabular-nums focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
            >
              {MINUTES_60.map((m) => (
                <option key={m} value={m}>
                  {pad2(m)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Large AM / PM Toggle Buttons */}
        <div className="col-span-5">
          <span className="mb-1 block text-xs font-medium text-slate-600">الفترة</span>
          <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-slate-200/80 p-1" role="group" aria-label={`${label} - صباحاً أم مساءً`}>
            <button
              type="button"
              onClick={() => setPeriod('AM')}
              aria-pressed={value.period === 'AM'}
              className={`min-h-[40px] rounded-md text-sm font-bold transition-colors whitespace-nowrap ${
                value.period === 'AM'
                  ? 'bg-slate-900 text-amber-400 shadow-sm'
                  : 'text-slate-700 hover:bg-white/70'
              }`}
            >
              ص
            </button>
            <button
              type="button"
              onClick={() => setPeriod('PM')}
              aria-pressed={value.period === 'PM'}
              className={`min-h-[40px] rounded-md text-sm font-bold transition-colors whitespace-nowrap ${
                value.period === 'PM'
                  ? 'bg-slate-900 text-amber-400 shadow-sm'
                  : 'text-slate-700 hover:bg-white/70'
              }`}
            >
              م
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
