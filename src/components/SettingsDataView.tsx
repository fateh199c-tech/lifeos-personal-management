import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Download,
  HardDrive,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  LifeOSDataSnapshot,
  NavSection,
  PrayerCalcMethod,
  PrayerMadhab,
  ThemeMode,
  UserPreferences,
} from '../types/lifeos';
import { toISODateString } from '../utils/lifeosLogic';
import { CITY_PRESETS, PRAYER_METHOD_LABELS } from '../utils/prayerTimes';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { NotificationPermState } from '../hooks/usePrayerScheduler';
import { CURRENCIES } from './FinanceView';
import { ConfirmModal } from './ConfirmModal';

interface SettingsDataViewProps {
  data: LifeOSDataSnapshot;
  isOnline: boolean;
  notificationPermission: NotificationPermState;
  onRequestNotificationPermission: () => Promise<NotificationPermState>;
  onSendTestNotification: () => Promise<{ ok: boolean; message: string }>;
  onNavigate: (section: NavSection) => void;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  onExportBackupJson: () => string;
  onImportBackupJson: (jsonText: string) => Promise<{ ok: boolean; error?: string }>;
  onClearAllData: () => Promise<void>;
}

export const SettingsDataView: React.FC<SettingsDataViewProps> = ({
  data,
  isOnline,
  notificationPermission,
  onRequestNotificationPermission,
  onSendTestNotification,
  onNavigate,
  onUpdatePreferences,
  onExportBackupJson,
  onImportBackupJson,
  onClearAllData,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [nameInput, setNameInput] = useState(data.preferences.displayName);
  const [statusMessage, setStatusMessage] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdatePreferences({ displayName: nameInput.trim() });
    setStatusMessage({ kind: 'success', text: 'Display name saved locally.' });
  };

  const handleSetTheme = async (theme: ThemeMode) => {
    await onUpdatePreferences({ theme });
  };

  const handleCityChange = async (cityName: string) => {
    const preset = CITY_PRESETS.find((c) => c.city === cityName);
    if (!preset) return;
    await onUpdatePreferences({
      prayerLocation: {
        city: preset.city,
        country: preset.country,
        latitude: preset.latitude,
        longitude: preset.longitude,
        configured: true,
      },
      prayerMethod: preset.defaultMethod,
      prayerMadhab: preset.defaultMadhab,
    });
    setStatusMessage({ kind: 'success', text: `Prayer location updated to ${preset.city}.` });
  };

  const handleTestNotif = async () => {
    const res = await onSendTestNotification();
    setStatusMessage({
      kind: res.ok ? 'success' : 'error',
      text: res.message,
    });
  };

  const handleExport = () => {
    const json = onExportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lifeos-backup-${toISODateString(new Date())}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setStatusMessage({ kind: 'success', text: 'Complete JSON backup downloaded.' });
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const result = await onImportBackupJson(text);
      if (result.ok) {
        setStatusMessage({ kind: 'success', text: 'Backup restored into local IndexedDB storage.' });
      } else {
        setStatusMessage({ kind: 'error', text: result.error || 'Import failed.' });
      }
    } catch {
      setStatusMessage({ kind: 'error', text: 'Unable to read the selected file.' });
    } finally {
      e.target.value = '';
    }
  };

  const handleClearConfirm = async () => {
    await onClearAllData();
    setNameInput('');
    setConfirmClearOpen(false);
    setStatusMessage({ kind: 'success', text: 'All local LifeOS data has been cleared.' });
  };

  const totalRecords =
    data.tasks.length +
    data.subjects.length +
    data.topics.length +
    data.studySessions.length +
    data.assignments.length +
    data.studyGoals.length +
    data.goals.length +
    data.habits.length +
    data.notes.length +
    data.projects.length +
    data.transactions.length +
    data.calendarEvents.length +
    data.quranLogs.length +
    data.islamicGoals.length +
    data.fastingLogs.length;

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          Settings, Privacy & Backups
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Manage appearance, currency, prayer calculation defaults, notifications, and local JSON backups.
        </p>
      </div>

      {statusMessage && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
            statusMessage.kind === 'success'
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
              : 'border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Personalisation, Theme & Currency */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
          Personalisation, Theme & Currency
        </h2>

        <form onSubmit={handleSaveName} className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1 max-w-sm">
            <label
              htmlFor="display-name-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Greeting name (optional)
            </label>
            <input
              id="display-name-input"
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Used in Dashboard greeting"
              className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <button
            type="submit"
            className="min-h-[40px] rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 whitespace-nowrap shrink-0"
          >
            Save Name
          </button>
        </form>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Appearance</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch between light and dark themes.
            </p>
          </div>
          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => void handleSetTheme('light')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                data.preferences.theme === 'light'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSetTheme('dark')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
                data.preferences.theme === 'dark'
                  ? 'bg-slate-900 text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>Dark</span>
            </button>
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              Personal Finance Currency
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Local currency used across Finance budgets, charts, and Dashboard summaries (default PKR).
            </p>
          </div>
          <select
            aria-label="Default currency"
            value={data.preferences.currency || 'PKR'}
            onChange={(e) => {
              void onUpdatePreferences({ currency: e.target.value });
              setStatusMessage({ kind: 'success', text: `Currency set to ${e.target.value}.` });
            }}
            className="min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Prayer Calculation & Notifications */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Prayer Location, Calculation & Notifications
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure offline prayer time defaults and browser notification permissions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('prayer')}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
          >
            Open Prayer & Alarms
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              City Preset
            </label>
            <select
              aria-label="Prayer city preset"
              value={
                CITY_PRESETS.some((c) => c.city === data.preferences.prayerLocation.city)
                  ? data.preferences.prayerLocation.city
                  : ''
              }
              onChange={(e) => void handleCityChange(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {!CITY_PRESETS.some((c) => c.city === data.preferences.prayerLocation.city) && (
                <option value="">Custom ({data.preferences.prayerLocation.city})</option>
              )}
              {CITY_PRESETS.map((c) => (
                <option key={c.city} value={c.city}>
                  {c.city}, {c.country}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Calculation Method
            </label>
            <select
              aria-label="Prayer calculation method"
              value={data.preferences.prayerMethod}
              onChange={(e) =>
                void onUpdatePreferences({ prayerMethod: e.target.value as PrayerCalcMethod })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              {(Object.keys(PRAYER_METHOD_LABELS) as PrayerCalcMethod[]).map((method) => (
                <option key={method} value={method}>
                  {PRAYER_METHOD_LABELS[method]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Asr Juristic School
            </label>
            <select
              aria-label="Asr juristic school"
              value={data.preferences.prayerMadhab}
              onChange={(e) =>
                void onUpdatePreferences({ prayerMadhab: e.target.value as PrayerMadhab })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="hanafi">Hanafi</option>
              <option value="shafi">Shafi / Standard</option>
            </select>
          </div>
        </div>

        <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Browser Notifications:{' '}
                <span className="font-mono capitalize">{notificationPermission}</span>
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Allow browser notifications to receive active-session prayer reminders.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {notificationPermission === 'default' && (
                <button
                  type="button"
                  onClick={() => void onRequestNotificationPermission()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                >
                  <Bell className="h-3.5 w-3.5" />
                  <span>Allow Notifications</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleTestNotif()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Bell className="h-3.5 w-3.5" />
                <span>Send Test Notification</span>
              </button>
            </div>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
            <p>
              <strong>PWA Notification Limit:</strong> Web apps can display reminders and play chimes while LifeOS is open or when the browser/OS permits background alerts, but cannot guarantee exact wake-up alarms when the browser or device is inactive or sleeping. For critical wake-up alarms such as Fajr, keep a native device clock alarm as backup.
            </p>
          </div>
        </div>
      </section>

      {/* Local Storage & Privacy Explanation */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Local-First Privacy & Device Storage
            </h2>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              All your tasks, prayer logs, Islamic records, study data, goals, habits, calendar events, personal finances, notes, and projects are stored exclusively on this device in IndexedDB. LifeOS uses no backend servers, accounts, or paid APIs.
            </p>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              <strong>Important:</strong> Locally saved data is separate on each device and browser. To transfer or back up your records across devices, use <strong>Export JSON Backup</strong> below and import that file on the other device.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-slate-100 dark:border-slate-800 pt-4 text-xs">
          <div>
            <p className="text-slate-500 dark:text-slate-400">Stored Records</p>
            <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
              {totalRecords}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">Tasks & Events</p>
            <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
              {data.tasks.length + data.calendarEvents.length}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">Finance Entries</p>
            <p className="mt-0.5 font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
              {data.transactions.length}
            </p>
          </div>
          <div>
            <p className="text-slate-500 dark:text-slate-400">Connection</p>
            <p className="mt-0.5 flex items-center gap-1 font-medium text-slate-900 dark:text-slate-100">
              {isOnline ? (
                <>
                  <Wifi className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>Online</span>
                </>
              ) : (
                <>
                  <WifiOff className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Offline</span>
                </>
              )}
            </p>
          </div>
        </div>
      </section>

      {/* Backup Export / Import / Clear All */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex items-start gap-3">
          <HardDrive className="mt-0.5 h-5 w-5 shrink-0 text-slate-500 dark:text-slate-400" />
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Backup & Restore
            </h2>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
              Export a complete JSON snapshot of your LifeOS data or restore from any LifeOS backup file.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>Export JSON Backup</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleFileImport(e)}
            className="hidden"
            aria-label="Import JSON backup file"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Upload className="h-4 w-4" />
            <span>Import JSON Backup</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 px-4 py-2 text-sm font-medium text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/50 transition-colors sm:ml-auto"
          >
            <Trash2 className="h-4 w-4" />
            <span>Clear All Data</span>
          </button>
        </div>
      </section>

      {/* PWA Installation & Offline Support */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-start gap-3">
          <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-slate-500 dark:text-slate-400" />
          <div className="space-y-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Offline Access & App Installation
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              LifeOS caches its interface locally with a service worker and calculates prayer times offline on your device after initial setup.
            </p>
            <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
              <p>
                <strong>Windows (Edge or Chrome):</strong> Click the install icon in the browser address bar or use the Install button when prompted.
              </p>
              <p>
                <strong>Android (Chrome or Edge):</strong> Tap the browser menu and select <em>Install app</em> or <em>Add to Home screen</em>.
              </p>
            </div>
          </div>
        </div>

        {isInstalled ? (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            LifeOS is currently running in installed standalone app mode.
          </p>
        ) : isInstallable ? (
          <button
            type="button"
            onClick={() => void install()}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-sm font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200"
          >
            <Download className="h-4 w-4" />
            <span>Install LifeOS on This Device</span>
          </button>
        ) : isIOS ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            On iPhone or iPad Safari, tap <strong>Share</strong> and choose <strong>Add to Home Screen</strong>.
          </p>
        ) : (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            If your browser supports app installation, you can also install LifeOS from the address bar or browser menu.
          </p>
        )}
      </section>

      <ConfirmModal
        open={confirmClearOpen}
        title="Clear all local LifeOS data?"
        description="This permanently deletes all tasks, prayer logs, Islamic records, study data, goals, habits, calendar events, finances, notes, and projects stored in this browser's IndexedDB. Export a JSON backup first if you want to keep a copy."
        confirmLabel="Clear All Data"
        destructive
        onConfirm={() => void handleClearConfirm()}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
};
