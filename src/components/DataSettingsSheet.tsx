import React, { useEffect } from 'react';
import { Cloud, Download, HardDrive, X } from 'lucide-react';
import type { CloudBackupController } from '../hooks/useFirebaseBackup';
import type { FleetDatabaseSnapshot } from '../types/fleet';
import { getLocalDateString } from '../utils/time';
import { CloudBackupPanel } from './CloudBackupPanel';

interface DataSettingsSheetProps {
  open: boolean;
  onClose: () => void;
  snapshot: FleetDatabaseSnapshot;
  cloudBackup: CloudBackupController;
  onRestoreSnapshot: (snapshot: FleetDatabaseSnapshot) => void;
}

export const DataSettingsSheet: React.FC<DataSettingsSheetProps> = ({
  open,
  onClose,
  snapshot,
  cloudBackup,
  onRestoreSnapshot,
}) => {
  useEffect(() => {
    if (!open) return;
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
  }, [open, onClose]);

  if (!open) return null;

  const handleDownloadJsonBackup = () => {
    const today = getLocalDateString();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `segelly-backup-${today}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="settings-sheet no-print"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="settings-sheet__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-sheet-title"
      >
        <div className="settings-sheet__head">
          <div>
            <h2 id="settings-sheet-title" className="settings-sheet__title">
              <Cloud aria-hidden="true" />
              النسخ الاحتياطي والبيانات
            </h2>
            <p className="settings-sheet__sub">
              نسخة Firebase السحابية، والنسخة الأساسية المحفوظة على هذا الجهاز.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="settings-sheet__close"
            aria-label="إغلاق نافذة النسخ الاحتياطي"
          >
            <X aria-hidden="true" />
          </button>
        </div>

        <div className="settings-sheet__body">
          <CloudBackupPanel controller={cloudBackup} onRestoreSnapshot={onRestoreSnapshot} />

          <section className="panel no-print" aria-labelledby="local-data-title">
            <div className="panel__head">
              <div>
                <h2 id="local-data-title" className="panel__title flex items-center gap-2">
                  <HardDrive size={17} aria-hidden="true" />
                  البيانات الأساسية على هذا الجهاز
                </h2>
                <p className="panel__sub">
                  المصدر الأساسي هو IndexedDB وLocalStorage على هذا الجهاز. النسخة السحابية إضافية.
                </p>
              </div>
              <span className="panel__meta">المصدر الأساسي</span>
            </div>
            <div className="panel__body">
              <div className="notice notice--info">
                <HardDrive aria-hidden="true" />
                <span>
                  يظل التطبيق يعمل بدون إنترنت، والبيانات محفوظة محلياً حتى لو تعذر رفع النسخة
                  السحابية. خذ نسخة JSON احتياطية دورية كطبقة إضافية.
                </span>
              </div>

              <div className="data-tools__body mt-3">
                <button
                  type="button"
                  onClick={handleDownloadJsonBackup}
                  className="btn btn--sm btn--outline"
                >
                  <Download aria-hidden="true" />
                  <span>نسخة JSON احتياطية</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
