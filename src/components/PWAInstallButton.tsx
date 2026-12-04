import React, { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="install-button"
        aria-label="تثبيت التطبيق"
        title="تثبيت التطبيق"
      >
        <Download aria-hidden="true" />
        <span>تثبيت</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="install-button"
          aria-label="تثبيت التطبيق على آيفون"
          title="تثبيت التطبيق"
        >
          <Smartphone aria-hidden="true" />
          <span>تثبيت</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4">
            <div className="panel w-full max-w-sm p-5" role="dialog" aria-modal="true" aria-labelledby="ios-install-title">
              <h3 id="ios-install-title" className="page-head__title" style={{ fontSize: 20 }}>
                تثبيت التطبيق على آيفون
              </h3>
              <ol className="mt-3 space-y-2 text-sm" style={{ color: 'var(--muted)', lineHeight: 1.7 }}>
                <li>1. اضغط على زر المشاركة (Share) في شريط Safari.</li>
                <li>2. اختر «إضافة إلى الشاشة الرئيسية» (Add to Home Screen).</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="btn btn--primary btn--block mt-5"
              >
                إغلاق
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div role="status" className="offline-banner no-print">
      <WifiOff aria-hidden="true" />
      <span>أنت بدون إنترنت الآن. كل السجلات محفوظة على هذا الجهاز ويستمر العمل بشكل طبيعي.</span>
    </div>
  );
};
