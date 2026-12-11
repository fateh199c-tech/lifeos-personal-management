import {
  CalculationMethod,
  Coordinates,
  Madhab,
  PrayerTimes,
} from 'adhan';
import type {
  PrayerCalcMethod,
  PrayerLocation,
  PrayerMadhab,
  PrayerName,
} from '../types/lifeos';

export interface CityPreset {
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  defaultMethod: PrayerCalcMethod;
  defaultMadhab: PrayerMadhab;
}

export const CITY_PRESETS: CityPreset[] = [
  { city: 'Karachi', country: 'Pakistan', latitude: 24.8607, longitude: 67.0011, defaultMethod: 'Karachi', defaultMadhab: 'hanafi' },
  { city: 'Lahore', country: 'Pakistan', latitude: 31.5204, longitude: 74.3587, defaultMethod: 'Karachi', defaultMadhab: 'hanafi' },
  { city: 'Islamabad', country: 'Pakistan', latitude: 33.6844, longitude: 73.0479, defaultMethod: 'Karachi', defaultMadhab: 'hanafi' },
  { city: 'Rawalpindi', country: 'Pakistan', latitude: 33.5651, longitude: 73.0169, defaultMethod: 'Karachi', defaultMadhab: 'hanafi' },
  { city: 'Peshawar', country: 'Pakistan', latitude: 34.0151, longitude: 71.5249, defaultMethod: 'Karachi', defaultMadhab: 'hanafi' },
  { city: 'Mecca', country: 'Saudi Arabia', latitude: 21.4225, longitude: 39.8262, defaultMethod: 'UmmAlQura', defaultMadhab: 'shafi' },
  { city: 'Madinah', country: 'Saudi Arabia', latitude: 24.4672, longitude: 39.6111, defaultMethod: 'UmmAlQura', defaultMadhab: 'shafi' },
  { city: 'Dubai', country: 'UAE', latitude: 25.2048, longitude: 55.2708, defaultMethod: 'Dubai', defaultMadhab: 'shafi' },
  { city: 'Istanbul', country: 'Turkey', latitude: 41.0082, longitude: 28.9784, defaultMethod: 'MuslimWorldLeague', defaultMadhab: 'hanafi' },
  { city: 'London', country: 'United Kingdom', latitude: 51.5072, longitude: -0.1276, defaultMethod: 'MuslimWorldLeague', defaultMadhab: 'shafi' },
  { city: 'New York', country: 'United States', latitude: 40.7128, longitude: -74.006, defaultMethod: 'NorthAmerica', defaultMadhab: 'shafi' },
  { city: 'Toronto', country: 'Canada', latitude: 43.6532, longitude: -79.3832, defaultMethod: 'NorthAmerica', defaultMadhab: 'shafi' },
  { city: 'Kuala Lumpur', country: 'Malaysia', latitude: 3.139, longitude: 101.6869, defaultMethod: 'MuslimWorldLeague', defaultMadhab: 'shafi' },
  { city: 'Cairo', country: 'Egypt', latitude: 30.0444, longitude: 31.2357, defaultMethod: 'Egyptian', defaultMadhab: 'shafi' },
];

export const PRAYER_METHOD_LABELS: Record<PrayerCalcMethod, string> = {
  Karachi: 'University of Islamic Sciences, Karachi',
  MuslimWorldLeague: 'Muslim World League',
  UmmAlQura: 'Umm al-Qura University, Makkah',
  Egyptian: 'Egyptian General Authority of Survey',
  NorthAmerica: 'ISNA (North America)',
  Dubai: 'Dubai',
  MoonsightingCommittee: 'Moonsighting Committee',
};

export const PRAYER_NAMES: { id: PrayerName; label: string }[] = [
  { id: 'fajr', label: 'Fajr' },
  { id: 'dhuhr', label: 'Dhuhr' },
  { id: 'asr', label: 'Asr' },
  { id: 'maghrib', label: 'Maghrib' },
  { id: 'isha', label: 'Isha' },
];

function getCalculationParams(method: PrayerCalcMethod, madhab: PrayerMadhab) {
  let params;
  switch (method) {
    case 'Karachi':
      params = CalculationMethod.Karachi();
      break;
    case 'UmmAlQura':
      params = CalculationMethod.UmmAlQura();
      break;
    case 'Egyptian':
      params = CalculationMethod.Egyptian();
      break;
    case 'NorthAmerica':
      params = CalculationMethod.NorthAmerica();
      break;
    case 'Dubai':
      params = CalculationMethod.Dubai();
      break;
    case 'MoonsightingCommittee':
      params = CalculationMethod.MoonsightingCommittee();
      break;
    case 'MuslimWorldLeague':
    default:
      params = CalculationMethod.MuslimWorldLeague();
      break;
  }
  params.madhab = madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  return params;
}

export interface DailyPrayerSchedule {
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date;
  isha: Date;
}

export function calculateDailyPrayerTimes(
  date: Date,
  location: PrayerLocation,
  method: PrayerCalcMethod,
  madhab: PrayerMadhab
): DailyPrayerSchedule {
  const coords = new Coordinates(location.latitude, location.longitude);
  const params = getCalculationParams(method, madhab);
  const pt = new PrayerTimes(coords, date, params);
  return {
    fajr: pt.fajr,
    sunrise: pt.sunrise,
    dhuhr: pt.dhuhr,
    asr: pt.asr,
    maghrib: pt.maghrib,
    isha: pt.isha,
  };
}

export interface NextPrayerResult {
  prayer: PrayerName;
  label: string;
  time: Date;
  remainingMs: number;
  isTomorrow: boolean;
}

export function getNextPrayer(
  now: Date,
  location: PrayerLocation,
  method: PrayerCalcMethod,
  madhab: PrayerMadhab
): NextPrayerResult {
  const todaySchedule = calculateDailyPrayerTimes(now, location, method, madhab);
  const ordered: { id: PrayerName; label: string; time: Date }[] = [
    { id: 'fajr', label: 'Fajr', time: todaySchedule.fajr },
    { id: 'dhuhr', label: 'Dhuhr', time: todaySchedule.dhuhr },
    { id: 'asr', label: 'Asr', time: todaySchedule.asr },
    { id: 'maghrib', label: 'Maghrib', time: todaySchedule.maghrib },
    { id: 'isha', label: 'Isha', time: todaySchedule.isha },
  ];

  for (const item of ordered) {
    if (item.time.getTime() > now.getTime()) {
      return {
        prayer: item.id,
        label: item.label,
        time: item.time,
        remainingMs: item.time.getTime() - now.getTime(),
        isTomorrow: false,
      };
    }
  }

  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowSchedule = calculateDailyPrayerTimes(tomorrow, location, method, madhab);
  return {
    prayer: 'fajr',
    label: 'Fajr',
    time: tomorrowSchedule.fajr,
    remainingMs: Math.max(0, tomorrowSchedule.fajr.getTime() - now.getTime()),
    isTomorrow: true,
  };
}

export function formatPrayerClock(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatCountdownMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

export function playGentleReminderChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5 E5 G5
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.16 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.16 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.48);
    });
  } catch {
    // Ignore audio context restrictions if blocked by browser autoplay policy
  }
}
