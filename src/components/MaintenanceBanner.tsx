import React from 'react';
import { AlertTriangle, Wrench } from 'lucide-react';
import { formatNumber, type MaintenanceStatus } from '../utils/calculations';

interface MaintenanceBannerProps {
  maintenance: MaintenanceStatus;
  onGoToOil: () => void;
}

export const MaintenanceBanner: React.FC<MaintenanceBannerProps> = ({
  maintenance,
  onGoToOil,
}) => {
  if (!maintenance.isAlert || maintenance.remainingKm === null || !maintenance.latestOilChange) {
    return null;
  }

  const isOverdue = maintenance.status === 'overdue';
  const remaining = Math.abs(maintenance.remainingKm);

  return (
    <section
      role="alert"
      data-testid="maintenance-alert-banner"
      className={`alert-banner no-print ${isOverdue ? 'alert-banner--overdue' : ''}`}
    >
      <div className="alert-banner__top">
        <div className="alert-banner__icon">
          <AlertTriangle aria-hidden="true" />
        </div>
        <div className="alert-banner__text">
          <p className="alert-banner__label">
            {isOverdue ? 'صيانة متأخرة' : 'صيانة قريبة'} · الزيت
          </p>
          <h2 className="alert-banner__title">
            {isOverdue ? 'تم تجاوز موعد تغيير زيت المحرك' : 'اقترب موعد تغيير زيت المحرك'}
          </h2>
          <p className="alert-banner__detail">
            العداد الحالي <strong>{formatNumber(maintenance.latestOdometer ?? 0)}</strong> كم
            {' · '}
            المستحق عند <strong>{formatNumber(maintenance.latestOilChange.next_due_km)}</strong> كم
          </p>
        </div>
      </div>

      <div className="alert-banner__side">
        <div className="alert-banner__distance">
          {formatNumber(remaining)}
          <small>{isOverdue ? 'كم تجاوز' : 'كم متبقية'}</small>
        </div>
        <button type="button" onClick={onGoToOil} className="btn btn--primary">
          <Wrench aria-hidden="true" />
          <span>تسجيل الغيار</span>
        </button>
      </div>
    </section>
  );
};
