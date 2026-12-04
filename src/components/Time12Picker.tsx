import React from 'react';
import type { Period12, Time12Value } from '../utils/time';
import { formatTime12Arabic, pad2 } from '../utils/time';

interface Time12PickerProps {
  idPrefix: string;
  label: string;
  value: Time12Value;
  onChange: (next: Time12Value) => void;
}

const HOURS_12 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const MINUTES_60 = Array.from({ length: 60 }, (_, index) => index);

export const Time12Picker: React.FC<Time12PickerProps> = ({
  idPrefix,
  label,
  value,
  onChange,
}) => {
  const setPeriod = (period: Period12) => onChange({ ...value, period });

  return (
    <fieldset className="time-picker">
      <legend className="time-picker__legend">
        <span>{label}</span>
        <span className="time-picker__readout" dir="rtl">
          {formatTime12Arabic(value)}
        </span>
      </legend>

      <div className="time-picker__grid">
        <div className="time-picker__cell">
          <label htmlFor={`${idPrefix}-hour`} className="time-picker__label">
            الساعة
          </label>
          <select
            id={`${idPrefix}-hour`}
            aria-label={`${label} - الساعة`}
            value={value.hour}
            onChange={(event) => onChange({ ...value, hour: Number(event.target.value) })}
            className="time-picker__select"
          >
            {HOURS_12.map((hour) => (
              <option key={hour} value={hour}>
                {pad2(hour)}
              </option>
            ))}
          </select>
        </div>

        <div className="time-picker__cell">
          <label htmlFor={`${idPrefix}-minute`} className="time-picker__label">
            الدقيقة
          </label>
          <select
            id={`${idPrefix}-minute`}
            aria-label={`${label} - الدقيقة`}
            value={value.minute}
            onChange={(event) => onChange({ ...value, minute: Number(event.target.value) })}
            className="time-picker__select"
          >
            {MINUTES_60.map((minute) => (
              <option key={minute} value={minute}>
                {pad2(minute)}
              </option>
            ))}
          </select>
        </div>

        <div className="time-picker__cell">
          <span className="time-picker__label">الفترة</span>
          <div
            className="time-picker__period"
            role="group"
            aria-label={`${label} - صباحاً أم مساءً`}
          >
            <button
              type="button"
              onClick={() => setPeriod('AM')}
              aria-pressed={value.period === 'AM'}
              className="time-picker__period-btn"
            >
              ص
            </button>
            <button
              type="button"
              onClick={() => setPeriod('PM')}
              aria-pressed={value.period === 'PM'}
              className="time-picker__period-btn"
            >
              م
            </button>
          </div>
        </div>
      </div>
    </fieldset>
  );
};
