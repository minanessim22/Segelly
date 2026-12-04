import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Cloud,
  CloudDownload,
  CloudUpload,
  KeyRound,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import type { CloudBackupController, CloudBackupStatus } from '../hooks/useFirebaseBackup';
import type { FirebaseWebConfig } from '../services/firebaseBackup';
import type { FleetDatabaseSnapshot } from '../types/fleet';
import { tapFeedback } from '../utils/haptics';
import { formatDateTimeArabic } from '../utils/time';

interface CloudBackupPanelProps {
  controller: CloudBackupController;
  onRestoreSnapshot: (snapshot: FleetDatabaseSnapshot) => void;
}

const STATUS_LABELS: Record<CloudBackupStatus, string> = {
  unconfigured: 'غير مفعل',
  initializing: 'جارٍ الاتصال',
  signed_out: 'بانتظار الدخول',
  idle: 'متصل',
  needs_choice: 'تحتاج اختيار',
  saving: 'جارٍ الرفع',
  saved: 'محفوظ',
  offline: 'بدون اتصال',
  restoring: 'جارٍ الاستعادة',
  error: 'خطأ',
};

function statusTone(status: CloudBackupStatus): 'ok' | 'warn' | 'error' | 'muted' {
  if (status === 'saved' || status === 'idle') return 'ok';
  if (status === 'needs_choice' || status === 'offline') return 'warn';
  if (status === 'error') return 'error';
  return 'muted';
}

function formatBackupTime(value: string | null): string {
  if (!value) return 'لا توجد نسخة بعد';
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp)) return value;
  return formatDateTimeArabic(timestamp);
}

const FirebaseConfigForm: React.FC<{ controller: CloudBackupController }> = ({
  controller,
}) => {
  const [apiKey, setApiKey] = useState(controller.config?.apiKey ?? '');
  const [authDomain, setAuthDomain] = useState(controller.config?.authDomain ?? '');
  const [projectId, setProjectId] = useState(controller.config?.projectId ?? '');
  const [appId, setAppId] = useState(controller.config?.appId ?? '');
  const [storageBucket, setStorageBucket] = useState(controller.config?.storageBucket ?? '');
  const [formError, setFormError] = useState('');
  const [saved, setSaved] = useState(false);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const next: FirebaseWebConfig = {
      apiKey: apiKey.trim(),
      authDomain: authDomain.trim(),
      projectId: projectId.trim(),
      appId: appId.trim(),
      storageBucket: storageBucket.trim() || undefined,
    };
    if (!next.apiKey || !next.authDomain || !next.projectId || !next.appId) {
      setFormError('أكمل الحقول الأربعة الأساسية أولاً.');
      return;
    }
    controller.saveConfig(next);
    setFormError('');
    setSaved(true);
    tapFeedback(12);
  };

  return (
    <form onSubmit={handleSubmit} className="cloud-config__body form-stack">
      <div className="form-grid">
        <div className="field">
          <label htmlFor="firebase-api-key" className="field__label">
            API key
          </label>
          <input
            id="firebase-api-key"
            dir="ltr"
            autoComplete="off"
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            className="input input--mono"
            style={{ textAlign: 'left' }}
          />
        </div>
        <div className="field">
          <label htmlFor="firebase-auth-domain" className="field__label">
            Auth domain
          </label>
          <input
            id="firebase-auth-domain"
            dir="ltr"
            autoComplete="off"
            value={authDomain}
            onChange={(event) => setAuthDomain(event.target.value)}
            className="input input--mono"
            style={{ textAlign: 'left' }}
          />
        </div>
        <div className="field">
          <label htmlFor="firebase-project-id" className="field__label">
            Project ID
          </label>
          <input
            id="firebase-project-id"
            dir="ltr"
            autoComplete="off"
            value={projectId}
            onChange={(event) => setProjectId(event.target.value)}
            className="input input--mono"
            style={{ textAlign: 'left' }}
          />
        </div>
        <div className="field">
          <label htmlFor="firebase-app-id" className="field__label">
            App ID
          </label>
          <input
            id="firebase-app-id"
            dir="ltr"
            autoComplete="off"
            value={appId}
            onChange={(event) => setAppId(event.target.value)}
            className="input input--mono"
            style={{ textAlign: 'left' }}
          />
        </div>
        <div className="field">
          <label htmlFor="firebase-storage" className="field__label">
            Storage bucket (اختياري)
          </label>
          <input
            id="firebase-storage"
            dir="ltr"
            autoComplete="off"
            value={storageBucket}
            onChange={(event) => setStorageBucket(event.target.value)}
            className="input input--mono"
            style={{ textAlign: 'left' }}
          />
        </div>
      </div>

      <p className="field__hint">
        إعدادات الويب هذه ليست سرية. الأمان الحقيقي يأتي من قواعد Firestore أدناه وعدم مشاركة كلمة المرور.
      </p>

      <div className="btn-row">
        <button type="submit" className="btn btn--primary">
          حفظ إعدادات Firebase
        </button>
      </div>

      {formError && (
        <p role="alert" className="notice notice--error">
          {formError}
        </p>
      )}
      {saved && (
        <p role="status" className="notice notice--success">
          تم حفظ الإعدادات. جارٍ الاتصال بـ Firebase...
        </p>
      )}

      <details className="cloud-help">
        <summary>خطوات إعداد مشروع Firebase</summary>
        <ol>
          <li>أنشئ مشروعاً من <a href="https://console.firebase.google.com/" target="_blank" rel="noreferrer">Firebase Console</a>.</li>
          <li>من Authentication فعّل طريقة Email/Password.</li>
          <li>أنشئ قاعدة Firestore في وضع Production.</li>
          <li>من Project settings أضف تطبيق ويب وانسخ قيم firebaseConfig.</li>
          <li>الصق القيم أعلاه، ثم طبّق قواعد الأمان الموضحة في مستند المشروع.</li>
        </ol>
        <pre dir="ltr" className="cloud-rules">
{`rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/backups/{backupId} {
      allow read, write:
        if request.auth != null
        && request.auth.uid == userId;
    }
  }
}`}
        </pre>
      </details>
    </form>
  );
};

const AuthForm: React.FC<{ controller: CloudBackupController }> = ({ controller }) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState('');

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setLocalError('أدخل البريد وكلمة المرور.');
      return;
    }
    if (password.length < 6) {
      setLocalError('كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
      return;
    }
    setLocalError('');
    tapFeedback();
    if (mode === 'signin') {
      await controller.signIn(trimmedEmail, password);
    } else {
      await controller.signUp(trimmedEmail, password);
    }
  };

  return (
    <div className="cloud-auth">
      <div className="cloud-auth__tabs" role="tablist" aria-label="دخول أو إنشاء حساب">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signin'}
          onClick={() => setMode('signin')}
          className={mode === 'signin' ? 'is-active' : ''}
        >
          <LogIn aria-hidden="true" />
          تسجيل الدخول
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signup'}
          onClick={() => setMode('signup')}
          className={mode === 'signup' ? 'is-active' : ''}
        >
          <UserPlus aria-hidden="true" />
          إنشاء حساب
        </button>
      </div>

      <form onSubmit={handleSubmit} className="form-stack mt-3">
        <div className="field">
          <label htmlFor="cloud-email" className="field__label">
            البريد الإلكتروني
          </label>
          <input
            id="cloud-email"
            type="email"
            dir="ltr"
            inputMode="email"
            autoComplete="email"
            placeholder="name@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="input input--mono"
            style={{ textAlign: 'left' }}
          />
        </div>
        <div className="field">
          <label htmlFor="cloud-password" className="field__label">
            كلمة المرور
          </label>
          <input
            id="cloud-password"
            type="password"
            dir="ltr"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            placeholder="6 أحرف على الأقل"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="input input--mono"
            style={{ textAlign: 'left' }}
          />
        </div>

        <button type="submit" disabled={controller.authBusy} className="btn btn--primary btn--block">
          {mode === 'signin' ? (
            <>
              <LogIn aria-hidden="true" />
              <span>تسجيل الدخول</span>
            </>
          ) : (
            <>
              <UserPlus aria-hidden="true" />
              <span>إنشاء حساب جديد</span>
            </>
          )}
        </button>

        {localError && (
          <p role="alert" className="notice notice--error">
            {localError}
          </p>
        )}
        {controller.error && (
          <p role="alert" className="notice notice--error">
            {controller.error}
          </p>
        )}

        <p className="field__hint">
          {mode === 'signup'
            ? 'أنشئ حسابك مرة واحدة. استخدم نفس البريد لاستعادة النسخة السحابية بعد مسح بيانات المتصفح أو تغيير الجهاز.'
            : 'سجّل الدخول بنفس الحساب على الجهاز الجديد ثم استعد النسخة السحابية.'}
        </p>
      </form>
    </div>
  );
};

export const CloudBackupPanel: React.FC<CloudBackupPanelProps> = ({
  controller,
  onRestoreSnapshot,
}) => {
  const [notice, setNotice] = useState('');
  const [busyAction, setBusyAction] = useState<'backup' | 'restore' | 'choice' | null>(null);
  const [showConfig, setShowConfig] = useState(false);
  const status = controller.status;
  const tone = statusTone(status);

  useEffect(() => {
    if (controller.config) setShowConfig(false);
  }, [controller.config?.projectId]);

  const handleBackup = async () => {
    setBusyAction('backup');
    setNotice('');
    const ok = await controller.backupNow();
    if (ok) setNotice('تم رفع نسخة سحابية جديدة.');
    setBusyAction(null);
  };

  const handleRestore = async () => {
    if (
      !window.confirm(
        'سيتم استبدال البيانات المحلية بالنسخة السحابية. هل أنت متأكد؟ يمكنك تصدير نسخة JSON محلية أولاً.'
      )
    ) {
      return;
    }
    setBusyAction('restore');
    setNotice('');
    const restored = await controller.restore();
    if (restored) {
      onRestoreSnapshot(restored);
      setNotice('تمت استعادة النسخة السحابية على هذا الجهاز.');
    }
    setBusyAction(null);
  };

  const handleUseLocal = async () => {
    setBusyAction('choice');
    setNotice('');
    const ok = await controller.enableLocalBackup();
    if (ok) setNotice('تم اعتماد بيانات هذا الجهاز ورفعها إلى Firebase.');
    setBusyAction(null);
  };

  return (
    <section className="panel cloud-panel no-print" aria-labelledby="cloud-backup-title">
      <div className="panel__head">
        <div>
          <h2 id="cloud-backup-title" className="panel__title flex items-center gap-2">
            <Cloud size={17} aria-hidden="true" />
            نسخة سحابية إضافية
          </h2>
          <p className="panel__sub">
            Firebase Firestore فوق التخزين المحلي. لا تستبدل IndexedDB، لكنها تحفظ نسخة خارج الجهاز.
          </p>
        </div>
        <span className={`cloud-status cloud-status--${tone}`}>{STATUS_LABELS[status]}</span>
      </div>

      <div className="panel__body">
        {status === 'unconfigured' && (
          <div className="form-stack">
            <p className="notice notice--info">
              <ShieldCheck aria-hidden="true" />
              <span>
                النسخة السحابية غير مفعلة. بياناتك محفوظة محلياً الآن، وأضف إعدادات Firebase لرفع نسخة إضافية.
              </span>
            </p>
            {!showConfig && (
              <button type="button" onClick={() => setShowConfig(true)} className="btn btn--primary">
                <KeyRound aria-hidden="true" />
                <span>إعداد Firebase</span>
              </button>
            )}
            {showConfig && (
              <div className="cloud-config cloud-config--flat">
                <FirebaseConfigForm controller={controller} />
              </div>
            )}
          </div>
        )}

        {status === 'initializing' && !controller.user && (
          <p role="status" className="notice notice--info">
            <RefreshCw className="animate-spin" aria-hidden="true" />
            <span>جارٍ الاتصال بـ Firebase...</span>
          </p>
        )}

        {!controller.user && status !== 'unconfigured' && status !== 'initializing' && (
          <div className="form-stack">
            {controller.config && (
              <p className="field__hint">
                الاتصال مهيأ. سجّل الدخول لتفعيل النسخة الاحتياطية التلقائية.
              </p>
            )}
            {status === 'error' && controller.error && (
              <p role="alert" className="notice notice--error">
                <AlertTriangle aria-hidden="true" />
                <span>{controller.error}</span>
              </p>
            )}
            <AuthForm controller={controller} />
            <div>
              <button
                type="button"
                onClick={() => setShowConfig((previous) => !previous)}
                className="btn btn--sm btn--ghost"
              >
                <KeyRound aria-hidden="true" />
                <span>{showConfig ? 'إخفاء إعدادات Firebase' : 'تعديل إعدادات Firebase'}</span>
              </button>
              {showConfig && (
                <div className="cloud-config cloud-config--flat">
                  <FirebaseConfigForm controller={controller} />
                </div>
              )}
            </div>
          </div>
        )}

        {controller.user && (
          <div className="form-stack">
            <div className="cloud-account">
              <div>
                <span className="cloud-account__label">الحساب المتصل</span>
                <strong className="cloud-account__email" dir="ltr">
                  {controller.user.email ?? controller.user.uid}
                </strong>
              </div>
              <button
                type="button"
                onClick={() => {
                  void controller.signOut();
                }}
                className="btn btn--sm btn--ghost"
              >
                <LogOut aria-hidden="true" />
                <span>دخول آخر</span>
              </button>
            </div>

            {status === 'initializing' ? (
              <p role="status" className="notice notice--info">
                <RefreshCw className="animate-spin" aria-hidden="true" />
                <span>جارٍ التحقق من النسخة السحابية لهذا الحساب...</span>
              </p>
            ) : status === 'needs_choice' ? (
              <div className="cloud-choice">
                <p className="cloud-choice__title">
                  <AlertTriangle aria-hidden="true" />
                  توجد نسخة سحابية محفوظة
                </p>
                <p className="cloud-choice__text">
                  آخر نسخة: <strong>{formatBackupTime(controller.lastBackupAt)}</strong>. اختر مصدر
                  البيانات قبل المتابعة حتى لا تُستبدل نسخة أحدث.
                </p>
                <div className="btn-row">
                  <button
                    type="button"
                    onClick={handleRestore}
                    disabled={busyAction !== null}
                    className="btn btn--primary"
                  >
                    <CloudDownload aria-hidden="true" />
                    <span>استعادة النسخة السحابية</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleUseLocal}
                    disabled={busyAction !== null}
                    className="btn btn--outline"
                  >
                    <CloudUpload aria-hidden="true" />
                    <span>اعتماد بيانات هذا الجهاز</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="cloud-meta">
                  <div>
                    <span className="cloud-meta__label">آخر نسخة سحابية</span>
                    <strong>{formatBackupTime(controller.lastBackupAt)}</strong>
                  </div>
                  <div>
                    <span className="cloud-meta__label">الرفع التلقائي</span>
                    <strong>
                      {controller.autoBackupEnabled ? 'بعد كل تعديل، خلال 4 ثوانٍ' : 'غير مفعل'}
                    </strong>
                  </div>
                </div>

                {status === 'offline' && (
                  <p className="notice notice--warn">
                    <AlertTriangle aria-hidden="true" />
                    <span>لا يوجد إنترنت الآن. البيانات محفوظة محلياً، وسيتم رفع نسخة عند عودة الاتصال.</span>
                  </p>
                )}

                <div className="btn-row">
                  <button
                    type="button"
                    onClick={handleBackup}
                    disabled={
                      busyAction !== null ||
                      status === 'saving' ||
                      status === 'restoring' ||
                      status === 'error'
                    }
                    className="btn btn--primary"
                  >
                    {status === 'saving' ? (
                      <RefreshCw className="animate-spin" aria-hidden="true" />
                    ) : (
                      <CloudUpload aria-hidden="true" />
                    )}
                    <span>{status === 'saving' ? 'جارٍ الرفع...' : 'رفع نسخة الآن'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRestore}
                    disabled={
                      !controller.hasCloudBackup ||
                      busyAction !== null ||
                      status === 'saving' ||
                      status === 'restoring'
                    }
                    className="btn btn--outline"
                  >
                    <CloudDownload aria-hidden="true" />
                    <span>استعادة من السحابة</span>
                  </button>
                </div>

                {status === 'saved' && (
                  <p className="notice notice--success">
                    <ShieldCheck aria-hidden="true" />
                    <span>آخر نسخة محفوظة على Firebase بنجاح.</span>
                  </p>
                )}
              </>
            )}

            {controller.error && (
              <p role="alert" className="notice notice--error">
                <AlertTriangle aria-hidden="true" />
                <span>{controller.error}</span>
              </p>
            )}
            {notice && (
              <p role="status" className="notice notice--success">
                {notice}
              </p>
            )}

            <details className="cloud-config">
              <summary>
                <span className="inline-flex items-center gap-2">
                  <KeyRound size={14} aria-hidden="true" />
                  إعدادات Firebase
                </span>
                <span className="cloud-config__chevron">‹</span>
              </summary>
              <div className="pt-3">
                <FirebaseConfigForm controller={controller} />
              </div>
            </details>
          </div>
        )}

        {!controller.user && status === 'unconfigured' && notice && (
          <p role="status" className="notice notice--success mt-3">
            {notice}
          </p>
        )}
      </div>
    </section>
  );
};
