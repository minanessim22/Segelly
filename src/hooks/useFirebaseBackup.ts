import { useCallback, useEffect, useRef, useState } from 'react';
import type { FleetDatabaseSnapshot } from '../types/fleet';
import {
  getConfigFromEnv,
  loadFirebaseBackupApi,
  type CloudUser,
  type FirebaseBackupApi,
  type FirebaseWebConfig,
} from '../services/firebaseBackup';
import { useOnlineStatus } from './useOnlineStatus';

export type CloudBackupStatus =
  | 'unconfigured'
  | 'initializing'
  | 'signed_out'
  | 'idle'
  | 'needs_choice'
  | 'saving'
  | 'saved'
  | 'offline'
  | 'restoring'
  | 'error';

export interface CloudBackupController {
  config: FirebaseWebConfig | null;
  status: CloudBackupStatus;
  user: CloudUser | null;
  lastBackupAt: string | null;
  hasCloudBackup: boolean;
  autoBackupEnabled: boolean;
  error: string | null;
  authBusy: boolean;
  saveConfig: (config: FirebaseWebConfig) => void;
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  backupNow: () => Promise<boolean>;
  restore: () => Promise<FleetDatabaseSnapshot | null>;
  enableLocalBackup: () => Promise<boolean>;
}

const CONFIG_KEY = 'madar_firebase_config_v1';
const AUTO_KEY_PREFIX = 'madar_firebase_auto_backup_v1_';

function isConfigComplete(config: FirebaseWebConfig | null): config is FirebaseWebConfig {
  return Boolean(
    config?.apiKey?.trim() &&
      config?.authDomain?.trim() &&
      config?.projectId?.trim() &&
      config?.appId?.trim()
  );
}

function loadStoredConfig(): FirebaseWebConfig | null {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FirebaseWebConfig;
      if (isConfigComplete(parsed)) return parsed;
    }
  } catch {
    // Fall through to environment config.
  }
  return getConfigFromEnv();
}

function mapFirebaseError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code)
      : '';
  const fallback = error instanceof Error ? error.message : 'حدث خطأ غير متوقع.';

  if (code.includes('auth/invalid-credential') || code.includes('auth/wrong-password')) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  }
  if (code.includes('auth/user-not-found')) {
    return 'لا يوجد حساب بهذا البريد. أنشئ حساباً جديداً أولاً.';
  }
  if (code.includes('auth/email-already-in-use')) {
    return 'هذا البريد مسجل بالفعل. سجّل الدخول بدلاً من إنشاء حساب.';
  }
  if (code.includes('auth/weak-password')) {
    return 'كلمة المرور ضعيفة. استخدم 6 أحرف على الأقل.';
  }
  if (code.includes('auth/invalid-email')) {
    return 'صيغة البريد الإلكتروني غير صحيحة.';
  }
  if (
    code.includes('auth/configuration-not-found') ||
    code.includes('auth/operation-not-allowed')
  ) {
    return 'تسجيل الدخول بالبريد غير مفعل في مشروع Firebase. فعّل Email/Password من Firebase Console.';
  }
  if (code.includes('auth/unauthorized-domain')) {
    return 'هذا النطاق غير مصرح به في Firebase. أضفه إلى Authentication > Authorized domains.';
  }
  if (code.includes('auth/invalid-api-key')) {
    return 'إعدادات Firebase غير صحيحة. راجع API key وProject ID.';
  }
  if (code.includes('auth/too-many-requests')) {
    return 'محاولات كثيرة. انتظر قليلاً ثم حاول مجدداً.';
  }
  if (code.includes('auth/network-request-failed')) {
    return 'تعذر الاتصال بخدمة Firebase. تحقق من الإنترنت وحاول مجدداً.';
  }
  if (code.includes('permission-denied')) {
    return 'Firestore رفض العملية. راجع قواعد الأمان وصلاحية الحساب.';
  }
  if (code.includes('unavailable')) {
    return 'خدمة Firebase غير متاحة مؤقتاً. حاول بعد قليل.';
  }
  if (code.includes('resource-exhausted')) {
    return 'تم تجاوز حد Firebase أو حجم البيانات. راجع خطة المشروع.';
  }
  return fallback;
}

function localAutoKey(uid: string): string {
  return `${AUTO_KEY_PREFIX}${uid}`;
}

export function useFirebaseBackup(
  snapshot: FleetDatabaseSnapshot,
  hydrated: boolean
): CloudBackupController {
  const [config, setConfig] = useState<FirebaseWebConfig | null>(() => loadStoredConfig());
  const [status, setStatus] = useState<CloudBackupStatus>(() =>
    loadStoredConfig() ? 'initializing' : 'unconfigured'
  );
  const [user, setUser] = useState<CloudUser | null>(null);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [hasCloudBackup, setHasCloudBackup] = useState(false);
  const [autoBackupEnabled, setAutoBackupEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const apiRef = useRef<FirebaseBackupApi | null>(null);
  const lastUploadedFingerprintRef = useRef<string>('');
  const isOnline = useOnlineStatus();

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    apiRef.current = null;
    setUser(null);
    setHasCloudBackup(false);
    setAutoBackupEnabled(false);
    setError(null);

    if (!config) {
      setStatus('unconfigured');
      return;
    }

    setStatus('initializing');
    void loadFirebaseBackupApi(config)
      .then((api) => {
        if (cancelled) return;
        apiRef.current = api;
        unsubscribe = api.onAuthStateChanged((nextUser) => {
          if (cancelled) return;
          if (!nextUser) {
            setUser(null);
            setHasCloudBackup(false);
            setAutoBackupEnabled(false);
            setLastBackupAt(null);
            setStatus('signed_out');
            return;
          }

          setUser({ uid: nextUser.uid, email: nextUser.email });
          setStatus('initializing');
          setError(null);
          setAutoBackupEnabled(false);
          void api
            .fetchBackupInfo(nextUser.uid)
            .then((info) => {
              if (cancelled) return;
              setHasCloudBackup(Boolean(info));
              setLastBackupAt(info?.backupAt ?? null);
              const autoEnabled =
                localStorage.getItem(localAutoKey(nextUser.uid)) === '1' || !info;
              setAutoBackupEnabled(autoEnabled);
              setStatus(info && !autoEnabled ? 'needs_choice' : 'idle');
            })
            .catch((fetchError) => {
              if (cancelled) return;
              setAutoBackupEnabled(false);
              setError(mapFirebaseError(fetchError));
              setStatus('error');
            });
        });
      })
      .catch((loadError) => {
        if (!cancelled) {
          setError(mapFirebaseError(loadError));
          setStatus('error');
        }
      });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [config]);

  const saveConfig = useCallback((nextConfig: FirebaseWebConfig) => {
    const normalized = {
      apiKey: nextConfig.apiKey.trim(),
      authDomain: nextConfig.authDomain.trim(),
      projectId: nextConfig.projectId.trim(),
      appId: nextConfig.appId.trim(),
      storageBucket: nextConfig.storageBucket?.trim() || undefined,
      messagingSenderId: nextConfig.messagingSenderId?.trim() || undefined,
    };
    try {
      localStorage.setItem(CONFIG_KEY, JSON.stringify(normalized));
    } catch {
      // The in-memory config still works for this session.
    }
    setConfig(normalized);
    setError(null);
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const api = apiRef.current;
    if (!api) {
      setError('أضف إعدادات Firebase أولاً.');
      return false;
    }
    setAuthBusy(true);
    setError(null);
    try {
      await api.signIn(email.trim(), password);
      return true;
    } catch (signInError) {
      setError(mapFirebaseError(signInError));
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const api = apiRef.current;
    if (!api) {
      setError('أضف إعدادات Firebase أولاً.');
      return false;
    }
    setAuthBusy(true);
    setError(null);
    try {
      await api.signUp(email.trim(), password);
      return true;
    } catch (signUpError) {
      setError(mapFirebaseError(signUpError));
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    const api = apiRef.current;
    if (!api) return;
    try {
      await api.signOut();
    } catch {
      // State is handled by the auth listener when possible.
    }
  }, []);

  const backupNow = useCallback(async () => {
    const api = apiRef.current;
    if (!api || !user) return false;
    if (!navigator.onLine) {
      setError('لا يوجد اتصال بالإنترنت. البيانات محفوظة محلياً وسيتم الرفع عند عودة الاتصال.');
      setStatus('offline');
      return false;
    }

    setStatus('saving');
    setError(null);
    try {
      const fingerprint = JSON.stringify(snapshot);
      const backupAt = await api.uploadSnapshot(user.uid, snapshot);
      lastUploadedFingerprintRef.current = fingerprint;
      setLastBackupAt(backupAt);
      setHasCloudBackup(true);
      setAutoBackupEnabled(true);
      try {
        localStorage.setItem(localAutoKey(user.uid), '1');
      } catch {
        // Non-critical.
      }
      setStatus('saved');
      return true;
    } catch (backupError) {
      setError(mapFirebaseError(backupError));
      setStatus('error');
      return false;
    }
  }, [snapshot, user]);

  const restore = useCallback(async () => {
    const api = apiRef.current;
    if (!api || !user) return null;
    if (!navigator.onLine) {
      setError('لا يوجد اتصال بالإنترنت لاستعادة النسخة السحابية.');
      setStatus('offline');
      return null;
    }

    setStatus('restoring');
    setError(null);
    try {
      const restored = await api.restoreSnapshot(user.uid);
      if (!restored) {
        setError('لا توجد نسخة سحابية محفوظة بعد.');
        setStatus('idle');
        return null;
      }
      setLastBackupAt(restored.backupAt);
      setHasCloudBackup(true);
      setAutoBackupEnabled(true);
      try {
        localStorage.setItem(localAutoKey(user.uid), '1');
      } catch {
        // Non-critical.
      }
      setStatus('idle');
      return restored.snapshot;
    } catch (restoreError) {
      setError(mapFirebaseError(restoreError));
      setStatus('error');
      return null;
    }
  }, [user]);

  const enableLocalBackup = useCallback(async () => {
    const api = apiRef.current;
    if (!api || !user) return false;
    setAutoBackupEnabled(true);
    try {
      localStorage.setItem(localAutoKey(user.uid), '1');
    } catch {
      // Non-critical.
    }
    return backupNow();
  }, [backupNow, user]);

  // Debounced automatic backup after local edits, only when signed in and online.
  useEffect(() => {
    if (!hydrated || !user || !autoBackupEnabled) return;
    if (!isOnline) {
      setStatus('offline');
      return;
    }
    const fingerprint = JSON.stringify(snapshot);
    const timer = window.setTimeout(() => {
      if (lastUploadedFingerprintRef.current === fingerprint) return;
      void backupNow();
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [snapshot, hydrated, user, autoBackupEnabled, isOnline, backupNow]);

  return {
    config,
    status,
    user,
    lastBackupAt,
    hasCloudBackup,
    autoBackupEnabled,
    error,
    authBusy,
    saveConfig,
    signIn,
    signUp,
    signOut,
    backupNow,
    restore,
    enableLocalBackup,
  };
}
