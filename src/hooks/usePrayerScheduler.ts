import { useCallback, useEffect, useRef, useState } from 'react';
import type { UserPreferences } from '../types/lifeos';
import {
  calculateDailyPrayerTimes,
  formatPrayerClock,
  playGentleReminderChime,
  PRAYER_NAMES,
} from '../utils/prayerTimes';
import { toISODateString } from '../utils/lifeosLogic';

export type NotificationPermState = NotificationPermission | 'unsupported';

export function usePrayerScheduler(preferences: UserPreferences) {
  const [permission, setPermission] = useState<NotificationPermState>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission;
  });

  const firedKeysRef = useRef<Set<string>>(new Set());

  const refreshPermission = useCallback(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      return 'unsupported' as const;
    }
    setPermission(Notification.permission);
    return Notification.permission;
  }, []);

  const requestPermission = useCallback(async (): Promise<NotificationPermState> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      return 'unsupported';
    }
    try {
      const res = await Notification.requestPermission();
      setPermission(res);
      return res;
    } catch {
      return refreshPermission();
    }
  }, [refreshPermission]);

  const sendTestNotification = useCallback(async (): Promise<{
    ok: boolean;
    message: string;
  }> => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      playGentleReminderChime();
      return {
        ok: false,
        message: 'Browser notifications are not supported on this device; played in-app chime only.',
      };
    }

    let currentPerm = Notification.permission;
    if (currentPerm === 'default') {
      currentPerm = await Notification.requestPermission();
      setPermission(currentPerm);
    }

    if (currentPerm !== 'granted') {
      playGentleReminderChime();
      return {
        ok: false,
        message:
          'Notification permission is blocked or not granted. Allow notifications in your browser settings to receive system alerts.',
      };
    }

    try {
      new Notification('LifeOS Prayer Reminder Test', {
        body: `Test alert for ${preferences.prayerLocation.city}. Notifications work while your browser permits alerts.`,
        icon: '/pwa-192x192.png',
        tag: 'lifeos-test-notification',
      });
      playGentleReminderChime();
      if ('vibrate' in navigator) {
        navigator.vibrate([150, 80, 150]);
      }
      return {
        ok: true,
        message: 'Test notification sent.',
      };
    } catch {
      playGentleReminderChime();
      return {
        ok: false,
        message: 'Could not display a system notification in this browser context.',
      };
    }
  }, [preferences.prayerLocation.city]);

  useEffect(() => {
    if (!preferences.prayerLocation.configured) return;

    const checkAlarms = () => {
      const now = new Date();
      const todayKey = toISODateString(now);
      const schedule = calculateDailyPrayerTimes(
        now,
        preferences.prayerLocation,
        preferences.prayerMethod,
        preferences.prayerMadhab
      );

      for (const p of PRAYER_NAMES) {
        const cfg = preferences.prayerAlarms[p.id];
        if (!cfg || !cfg.enabled) continue;

        const prayerTime = schedule[p.id];
        const triggerMs = prayerTime.getTime() - cfg.minutesBefore * 60 * 1000;
        const diffMs = now.getTime() - triggerMs;

        // Trigger within a 45-second window once per day per prayer
        const firedId = `${todayKey}:${p.id}:${cfg.minutesBefore}`;
        if (diffMs >= 0 && diffMs <= 45000 && !firedKeysRef.current.has(firedId)) {
          firedKeysRef.current.add(firedId);

          if (cfg.sound) {
            playGentleReminderChime();
          }
          if (cfg.vibrate && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate([200, 100, 200]);
          }
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            try {
              const title =
                cfg.minutesBefore > 0
                  ? `${p.label} in ${cfg.minutesBefore} minutes`
                  : `${p.label} prayer time`;
              new Notification(title, {
                body: `${p.label} (${formatPrayerClock(prayerTime)}) — ${preferences.prayerLocation.city}`,
                icon: '/pwa-192x192.png',
                tag: `lifeos-prayer-${p.id}-${todayKey}`,
              });
            } catch {
              // Ignore notification creation errors
            }
          }
        }
      }
    };

    checkAlarms();
    const intervalId = window.setInterval(checkAlarms, 15000);
    return () => window.clearInterval(intervalId);
  }, [preferences]);

  return {
    permission,
    requestPermission,
    sendTestNotification,
  };
}
