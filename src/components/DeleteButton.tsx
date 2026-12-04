import React, { useEffect, useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';

interface DeleteButtonProps {
  label: string;
  onConfirm: () => void;
}

/**
 * Two-step delete control for field use: the first tap arms the action,
 * the second tap commits it, and the armed state expires by itself.
 */
export const DeleteButton: React.FC<DeleteButtonProps> = ({ label, onConfirm }) => {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), 3500);
    return () => window.clearTimeout(timer);
  }, [armed]);

  return (
    <button
      type="button"
      className={`icon-btn icon-btn--danger ${armed ? 'is-armed' : ''}`}
      aria-label={armed ? `تأكيد حذف ${label}` : `حذف ${label}`}
      title={armed ? 'اضغط مرة أخرى للتأكيد' : 'حذف'}
      onClick={() => {
        if (!armed) {
          setArmed(true);
          return;
        }
        setArmed(false);
        onConfirm();
      }}
    >
      {armed ? (
        <>
          <AlertTriangle aria-hidden="true" />
          <span>تأكيد</span>
        </>
      ) : (
        <Trash2 aria-hidden="true" />
      )}
    </button>
  );
};
