import React, { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Circle,
  Compass,
  Info,
  MapPin,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  PrayerCalcMethod,
  PrayerDayLog,
  PrayerMadhab,
  PrayerName,
  UserPreferences,
} from '../types/lifeos';
import {
  calculateDailyPrayerTimes,
  CITY_PRESETS,
  formatCountdownMs,
  formatPrayerClock,
  getNextPrayer,
  PRAYER_METHOD_LABELS,
  PRAYER_NAMES,
} from '../utils/prayerTimes';
import { toISODateString } from '../utils/lifeosLogic';
import type { NotificationPermState } from '../hooks/usePrayerScheduler';

interface PrayerViewProps {
  preferences: UserPreferences;
  prayerLogs: PrayerDayLog[];
  notificationPermission: NotificationPermState;
  onRequestNotificationPermission: () => Promise<NotificationPermState>;
  onSendTestNotification: () => Promise<{ ok: boolean; message: string }>;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  onTogglePrayerCompleted: (dateStr: string, prayer: PrayerName) => Promise<void>;
}

export const PrayerView: React.FC<PrayerViewProps> = ({
  preferences,
  prayerLogs,
  notificationPermission,
  onRequestNotificationPermission,
  onSendTestNotification,
  onUpdatePreferences,
  onTogglePrayerCompleted,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [settingsOpen, setSettingsOpen] = useState(!preferences.prayerLocation.configured);
  const [cityInput, setCityInput] = useState(preferences.prayerLocation.city);
  const [countryInput, setCountryInput] = useState(preferences.prayerLocation.country);
  const [latInput, setLatInput] = useState(String(preferences.prayerLocation.latitude));
  const [lngInput, setLngInput] = useState(String(preferences.prayerLocation.longitude));
  const [locError, setLocError] = useState<string | null>(null);
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const todayStr = toISODateString(now);
  const todayLog = prayerLogs.find((l) => l.id === todayStr);

  const schedule = calculateDailyPrayerTimes(
    now,
    preferences.prayerLocation,
    preferences.prayerMethod,
    preferences.prayerMadhab
  );

  const nextPrayer = getNextPrayer(
    now,
    preferences.prayerLocation,
    preferences.prayerMethod,
    preferences.prayerMadhab
  );

  const completedTodayCount = PRAYER_NAMES.filter(
    (p) => todayLog?.completed[p.id]
  ).length;

  const handleSelectCityPreset = async (presetCity: string) => {
    const preset = CITY_PRESETS.find((c) => c.city === presetCity);
    if (!preset) return;
    setCityInput(preset.city);
    setCountryInput(preset.country);
    setLatInput(String(preset.latitude));
    setLngInput(String(preset.longitude));
    setLocError(null);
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
  };

  const handleSaveManualLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(latInput);
    const lng = Number(lngInput);
    if (!cityInput.trim()) {
      setLocError('Please enter a city name.');
      return;
    }
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setLocError('Latitude must be between -90 and 90.');
      return;
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      setLocError('Longitude must be between -180 and 180.');
      return;
    }
    setLocError(null);
    await onUpdatePreferences({
      prayerLocation: {
        city: cityInput.trim(),
        country: countryInput.trim(),
        latitude: lat,
        longitude: lng,
        configured: true,
      },
    });
    setSettingsOpen(false);
  };

  const handleUseBrowserGeo = () => {
    if (!('geolocation' in navigator)) {
      setLocError('Geolocation is not supported in this browser. Choose a city preset or enter coordinates manually.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        setLatInput(String(lat));
        setLngInput(String(lng));
        if (!cityInput.trim()) setCityInput('Current Location');
        setLocError(null);
        await onUpdatePreferences({
          prayerLocation: {
            city: cityInput.trim() || 'Current Location',
            country: countryInput.trim(),
            latitude: lat,
            longitude: lng,
            configured: true,
          },
        });
      },
      () => {
        setLocError('Could not retrieve device location. Select a city preset or enter coordinates manually.');
      }
    );
  };

  const updateAlarm = async (
    prayer: PrayerName,
    patch: Partial<UserPreferences['prayerAlarms'][PrayerName]>
  ) => {
    await onUpdatePreferences({
      prayerAlarms: {
        ...preferences.prayerAlarms,
        [prayer]: {
          ...preferences.prayerAlarms[prayer],
          ...patch,
        },
      },
    });
  };

  const handleTestNotification = async () => {
    const res = await onSendTestNotification();
    setNotifFeedback(res.message);
  };

  const handleRequestNotifications = async () => {
    const res = await onRequestNotificationPermission();
    if (res === 'granted') {
      setNotifFeedback('Browser notification permission granted.');
    } else if (res === 'denied') {
      setNotifFeedback('Notification permission is denied in browser settings.');
    } else if (res === 'unsupported') {
      setNotifFeedback('Browser notifications are not supported here.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Prayer Times & Namaz Alarms
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Offline local prayer calculations for {preferences.prayerLocation.city}
            {preferences.prayerLocation.country ? `, ${preferences.prayerLocation.country}` : ''} ·{' '}
            {PRAYER_METHOD_LABELS[preferences.prayerMethod]}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSettingsOpen((v) => !v)}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <MapPin className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <span>{settingsOpen ? 'Hide Location & Method' : 'Location & Method'}</span>
        </button>
      </div>

      {!preferences.prayerLocation.configured && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-4 text-sm text-amber-900 dark:text-amber-200">
          Select your city or enter coordinates below to confirm your local prayer calculation settings. Once saved, all prayer times work completely offline.
        </div>
      )}

      {/* Location & Calculation Method Panel */}
      {settingsOpen && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Location & Calculation Settings
            </h2>
            <button
              type="button"
              onClick={handleUseBrowserGeo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 self-start"
            >
              <Compass className="h-3.5 w-3.5" />
              <span>Detect Coordinates</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="city-preset" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Quick City Preset
              </label>
              <select
                id="city-preset"
                value={
                  CITY_PRESETS.some((c) => c.city === preferences.prayerLocation.city)
                    ? preferences.prayerLocation.city
                    : ''
                }
                onChange={(e) => void handleSelectCityPreset(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="">Choose a city...</option>
                {CITY_PRESETS.map((c) => (
                  <option key={c.city} value={c.city}>
                    {c.city}, {c.country}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="calc-method" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Calculation Method
              </label>
              <select
                id="calc-method"
                value={preferences.prayerMethod}
                onChange={(e) =>
                  void onUpdatePreferences({
                    prayerMethod: e.target.value as PrayerCalcMethod,
                    prayerLocation: { ...preferences.prayerLocation, configured: true },
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {Object.entries(PRAYER_METHOD_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="asr-madhab" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Asr Juristic School
              </label>
              <select
                id="asr-madhab"
                value={preferences.prayerMadhab}
                onChange={(e) =>
                  void onUpdatePreferences({
                    prayerMadhab: e.target.value as PrayerMadhab,
                    prayerLocation: { ...preferences.prayerLocation, configured: true },
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="hanafi">Hanafi</option>
                <option value="shafi">Standard (Shafi, Maliki, Hanbali)</option>
              </select>
            </div>
          </div>

          <form onSubmit={handleSaveManualLocation} className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
            {locError && (
              <p className="rounded-lg bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">
                {locError}
              </p>
            )}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label htmlFor="manual-city" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  City
                </label>
                <input
                  id="manual-city"
                  type="text"
                  value={cityInput}
                  onChange={(e) => setCityInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="manual-country" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Country
                </label>
                <input
                  id="manual-country"
                  type="text"
                  value={countryInput}
                  onChange={(e) => setCountryInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="manual-lat" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Latitude
                </label>
                <input
                  id="manual-lat"
                  type="number"
                  step="any"
                  value={latInput}
                  onChange={(e) => setLatInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="manual-lng" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Longitude
                </label>
                <input
                  id="manual-lng"
                  type="number"
                  step="any"
                  value={lngInput}
                  onChange={(e) => setLngInput(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
              >
                Save Location
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Next Prayer Countdown + Daily Completion Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <section className="md:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Next Prayer {nextPrayer.isTomorrow ? '(Tomorrow)' : ''}
            </p>
            <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-50">
              {nextPrayer.label}{' '}
              <span className="font-mono text-lg font-medium text-slate-500 dark:text-slate-400">
                at {formatPrayerClock(nextPrayer.time)}
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono">
              Sunrise today: {formatPrayerClock(schedule.sunrise)}
            </p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-slate-500 dark:text-slate-400">Time Remaining</p>
            <p className="mt-1 font-mono text-3xl font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
              {formatCountdownMs(nextPrayer.remainingMs)}
            </p>
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Prayers Logged Today
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
            {completedTodayCount} / 5
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {todayStr} · Private local log
          </p>
        </section>
      </div>

      {/* Five Daily Prayers Table + Individual Alarm Settings */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Daily Prayer Schedule & Alarms
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
            {todayStr}
          </span>
        </div>

        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {PRAYER_NAMES.map((p) => {
            const prayerTime = schedule[p.id];
            const isDone = Boolean(todayLog?.completed[p.id]);
            const isNext = !nextPrayer.isTomorrow && nextPrayer.prayer === p.id;
            const alarm = preferences.prayerAlarms[p.id];

            return (
              <li
                key={p.id}
                className={`px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${
                  isNext ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => void onTogglePrayerCompleted(todayStr, p.id)}
                    aria-label={
                      isDone
                        ? `Mark ${p.label} as not completed`
                        : `Mark ${p.label} as prayed`
                    }
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:text-emerald-600"
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Circle className="h-5 w-5" />
                    )}
                  </button>

                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-semibold text-slate-900 dark:text-slate-50">
                        {p.label}
                      </span>
                      {isNext && (
                        <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                          · Next
                        </span>
                      )}
                      {isDone && (
                        <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          · Prayed
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-sm text-slate-600 dark:text-slate-300">
                      {formatPrayerClock(prayerTime)}
                    </p>
                  </div>
                </div>

                {/* Alarm customization controls */}
                <div className="flex flex-wrap items-center gap-2 pl-12 sm:pl-0">
                  <button
                    type="button"
                    onClick={() => void updateAlarm(p.id, { enabled: !alarm.enabled })}
                    aria-label={
                      alarm.enabled
                        ? `Disable alarm for ${p.label}`
                        : `Enable alarm for ${p.label}`
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      alarm.enabled
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {alarm.enabled ? (
                      <Bell className="h-3.5 w-3.5" />
                    ) : (
                      <BellOff className="h-3.5 w-3.5" />
                    )}
                    <span>{alarm.enabled ? 'Alarm On' : 'Alarm Off'}</span>
                  </button>

                  {alarm.enabled && (
                    <>
                      <select
                        value={alarm.minutesBefore}
                        onChange={(e) =>
                          void updateAlarm(p.id, { minutesBefore: Number(e.target.value) })
                        }
                        aria-label={`${p.label} reminder lead time`}
                        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-200"
                      >
                        <option value={0}>At prayer time</option>
                        <option value={5}>5 min before</option>
                        <option value={10}>10 min before</option>
                        <option value={15}>15 min before</option>
                        <option value={30}>30 min before</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => void updateAlarm(p.id, { sound: !alarm.sound })}
                        aria-label={`Toggle sound for ${p.label}`}
                        title={alarm.sound ? 'Sound enabled' : 'Sound muted'}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg border ${
                          alarm.sound
                            ? 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                            : 'border-slate-200 dark:border-slate-800 text-slate-400'
                        }`}
                      >
                        {alarm.sound ? (
                          <Volume2 className="h-3.5 w-3.5" />
                        ) : (
                          <VolumeX className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Notification Permissions, Test Alert & Honest Browser Limitation Disclosure */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Notification Preferences & Reliability Notice
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Browser permission status:{' '}
              <span className="font-medium text-slate-800 dark:text-slate-200 capitalize">
                {notificationPermission}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {notificationPermission !== 'granted' && notificationPermission !== 'unsupported' && (
              <button
                type="button"
                onClick={() => void handleRequestNotifications()}
                className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
              >
                Enable Notifications
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleTestNotification()}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Send Test Notification
            </button>
          </div>
        </div>

        {notifFeedback && (
          <p role="status" className="rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200">
            {notifFeedback}
          </p>
        )}

        <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          <div>
            <strong className="text-slate-800 dark:text-slate-200">
              Important Browser & OS Alarm Limitation:
            </strong>{' '}
            LifeOS is a web application (PWA). Prayer alarms and chimes work reliably while the app is open or active in your browser. However, web browsers and mobile operating systems (Windows, Android, iOS) restrict background timers when a tab is closed or the device enters deep sleep, so a browser notification is <strong>not equivalent to a native Android or system alarm service</strong> and cannot be guaranteed when the browser is inactive.
          </div>
        </div>
      </section>
    </div>
  );
};
