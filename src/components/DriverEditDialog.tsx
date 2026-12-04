import React, { useEffect, useState } from 'react';
import { Pencil, X } from 'lucide-react';
import type { Driver, DriverPayType } from '../types/fleet';
import { tapFeedback } from '../utils/haptics';

interface DriverEditDialogProps {
  driver: Driver;
  onClose: () => void;
  onSave: (
    id: string,
    updates: Pick<Driver, 'name' | 'phone' | 'pay_type' | 'rate'>
  ) => void;
}

export const DriverEditDialog: React.FC<DriverEditDialogProps> = ({
  driver,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(driver.name);
  const [phone, setPhone] = useState(driver.phone);
  const [payType, setPayType] = useState<DriverPayType>(driver.pay_type);
  const [rate, setRate] = useState(String(driver.rate));
  const [error, setError] = useState('');

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedName = name.trim();
    const parsedRate = Number(rate);
    if (trimmedName.length < 2) {
      setError('أدخل اسم السائق بالكامل.');
      return;
    }
    if (!Number.isFinite(parsedRate) || parsedRate <= 0) {
      setError('أدخل قيمة أجر صحيحة أكبر من 0.');
      return;
    }
    onSave(driver.id, {
      name: trimmedName,
      phone: phone.trim(),
      pay_type: payType,
      rate: Math.round(parsedRate * 100) / 100,
    });
    tapFeedback(12);
    onClose();
  };

  return (
    <div
      className="driver-edit-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="driver-edit-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="driver-edit-title"
      >
        <div className="driver-edit-head">
          <div>
            <h2 id="driver-edit-title" className="driver-edit-title">
              <Pencil aria-hidden="true" />
              تعديل بيانات السائق
            </h2>
            <p className="driver-edit-sub">عدّل الاسم أو الهاتف أو نظام وأجر السائق.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="driver-edit-close"
            aria-label="إغلاق تعديل السائق"
          >
            <X aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="driver-edit-body form-stack">
          <div className="field">
            <label htmlFor="edit-driver-name" className="field__label">
              اسم السائق
            </label>
            <input
              id="edit-driver-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="input"
            />
          </div>

          <div className="field">
            <label htmlFor="edit-driver-phone" className="field__label">
              رقم الهاتف
            </label>
            <input
              id="edit-driver-phone"
              type="tel"
              dir="ltr"
              inputMode="tel"
              autoComplete="tel"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className="input input--mono"
              style={{ textAlign: 'left' }}
            />
          </div>

          <div className="form-grid">
            <div className="field">
              <label htmlFor="edit-driver-paytype" className="field__label">
                نظام الأجر
              </label>
              <select
                id="edit-driver-paytype"
                value={payType}
                onChange={(event) => setPayType(event.target.value as DriverPayType)}
                className="select"
              >
                <option value="daily">يومية</option>
                <option value="hourly">بالساعة</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="edit-driver-rate" className="field__label">
                قيمة الأجر (ج.م)
              </label>
              <input
                id="edit-driver-rate"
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

          <p className="notice notice--info">
            تعديل قيمة الأجر يعيد حساب المستحقات في التقارير السابقة لهذا السائق أيضاً.
          </p>

          {error && (
            <p role="alert" className="notice notice--error">
              {error}
            </p>
          )}

          <div className="btn-row">
            <button type="submit" className="btn btn--primary">
              <Pencil aria-hidden="true" />
              <span>حفظ التعديل</span>
            </button>
            <button type="button" onClick={onClose} className="btn btn--outline">
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
