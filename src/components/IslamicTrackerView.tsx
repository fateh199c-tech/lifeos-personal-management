import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  Lock,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  AdhkarDayLog,
  FastingLog,
  IslamicGoal,
  PrayerDayLog,
  QuranReadingLog,
  UserPreferences,
} from '../types/lifeos';
import { SURAHS } from '../utils/surahs';
import { PRAYER_NAMES } from '../utils/prayerTimes';
import { addDays, toISODateString } from '../utils/lifeosLogic';

interface IslamicTrackerViewProps {
  quranLogs: QuranReadingLog[];
  adhkarLogs: AdhkarDayLog[];
  islamicGoals: IslamicGoal[];
  prayerLogs: PrayerDayLog[];
  fastingLogs: FastingLog[];
  preferences: UserPreferences;
  onAddQuranLog: (input: Omit<QuranReadingLog, 'id' | 'createdAt'>) => Promise<void>;
  onDeleteQuranLog: (id: string) => Promise<void>;
  onToggleAdhkarItem: (dateStr: string, adhkarId: string) => Promise<void>;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  onSaveIslamicGoal: (input: Omit<IslamicGoal, 'id' | 'createdAt'> & { id?: string }) => Promise<void>;
  onToggleIslamicGoal: (id: string) => Promise<void>;
  onDeleteIslamicGoal: (id: string) => Promise<void>;
  onTogglePrayerCompleted: (dateStr: string, prayer: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha') => Promise<void>;
  onSaveFastingLog: (entry: Omit<FastingLog, 'id'>) => Promise<void>;
  onDeleteFastingLog: (dateStr: string) => Promise<void>;
}

const DEFAULT_ADHKAR = [
  { id: 'morning-ayat-kursi', title: 'Ayatul Kursi (Morning)', timing: 'Morning' },
  { id: 'morning-quls', title: 'Surah Al-Ikhlas, Al-Falaq & An-Nas (3x)', timing: 'Morning' },
  { id: 'morning-sayyid', title: 'Sayyidul Istighfar', timing: 'Morning' },
  { id: 'tasbih-fatima', title: 'SubhanAllah 33 · Alhamdulillah 33 · AllahuAkbar 34', timing: 'After Salah' },
  { id: 'evening-ayat-kursi', title: 'Ayatul Kursi (Evening / Before Sleep)', timing: 'Evening' },
  { id: 'evening-quls', title: 'Surah Al-Ikhlas, Al-Falaq & An-Nas (Evening 3x)', timing: 'Evening' },
];

export const IslamicTrackerView: React.FC<IslamicTrackerViewProps> = ({
  quranLogs,
  adhkarLogs,
  islamicGoals,
  prayerLogs,
  fastingLogs,
  preferences,
  onAddQuranLog,
  onDeleteQuranLog,
  onToggleAdhkarItem,
  onUpdatePreferences,
  onSaveIslamicGoal,
  onToggleIslamicGoal,
  onDeleteIslamicGoal,
  onTogglePrayerCompleted,
  onSaveFastingLog,
  onDeleteFastingLog,
}) => {
  const todayStr = toISODateString(new Date());
  const [tab, setTab] = useState<'quran' | 'adhkar' | 'history' | 'goals' | 'fasting'>('quran');

  // Quran form
  const latestQuran = quranLogs[0];
  const [surahNum, setSurahNum] = useState<number>(latestQuran?.surahNumber || 1);
  const [ayahNum, setAyahNum] = useState<number>(latestQuran?.ayahNumber || 1);
  const [pagesRead, setPagesRead] = useState<string>('2');
  const [quranDate, setQuranDate] = useState(todayStr);
  const [quranNotes, setQuranNotes] = useState('');

  // Custom Adhkar
  const [newAdhkarTitle, setNewAdhkarTitle] = useState('');
  const [newAdhkarTiming, setNewAdhkarTiming] = useState('Daily');

  // Islamic Goal
  const [goalTitle, setGoalTitle] = useState('');
  const [goalCategory, setGoalCategory] = useState('Memorisation');
  const [goalTarget, setGoalTarget] = useState('');

  // Fasting
  const [fastDate, setFastDate] = useState(todayStr);
  const [fastKind, setFastKind] = useState<'sunnah' | 'ramadan' | 'voluntary'>('sunnah');
  const [fastNotes, setFastNotes] = useState('');

  const selectedSurah = SURAHS.find((s) => s.number === surahNum) || SURAHS[0];
  const totalPagesRead = quranLogs.reduce((acc, q) => acc + q.pagesRead, 0);

  const allAdhkar = useMemo(
    () => [...DEFAULT_ADHKAR, ...(preferences.customAdhkar || [])],
    [preferences.customAdhkar]
  );
  const todayAdhkarLog = adhkarLogs.find((a) => a.id === todayStr);
  const completedAdhkarSet = new Set(todayAdhkarLog?.completedIds || []);

  const recentDates = useMemo(() => {
    const list: string[] = [];
    for (let i = 0; i < 10; i++) {
      list.push(addDays(todayStr, -i));
    }
    return list;
  }, [todayStr]);

  const handleLogQuran = async (e: React.FormEvent) => {
    e.preventDefault();
    const clampedAyah = Math.max(1, Math.min(selectedSurah.ayahs, ayahNum || 1));
    const pages = Math.max(0, Number(pagesRead) || 0);
    await onAddQuranLog({
      surahNumber: selectedSurah.number,
      surahName: selectedSurah.name,
      ayahNumber: clampedAyah,
      pagesRead: pages,
      date: quranDate || todayStr,
      notes: quranNotes.trim() || undefined,
    });
    setQuranNotes('');
  };

  const handleAddCustomAdhkar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdhkarTitle.trim()) return;
    const item = {
      id: `custom-${Date.now().toString(36)}`,
      title: newAdhkarTitle.trim(),
      timing: newAdhkarTiming,
    };
    await onUpdatePreferences({
      customAdhkar: [...(preferences.customAdhkar || []), item],
    });
    setNewAdhkarTitle('');
  };

  const handleAddIslamicGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    await onSaveIslamicGoal({
      title: goalTitle.trim(),
      category: goalCategory,
      targetDate: goalTarget || undefined,
      completed: false,
    });
    setGoalTitle('');
    setGoalTarget('');
  };

  const handleLogFast = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveFastingLog({
      date: fastDate || todayStr,
      fasted: true,
      kind: fastKind,
      notes: fastNotes.trim() || undefined,
    });
    setFastNotes('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Islamic Daily Tracker
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Track Quran reading, daily adhkar, prayer consistency, learning goals, and optional fasting.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <Lock className="h-3.5 w-3.5" />
          <span>Optional & private on this device</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 w-fit" role="tablist">
        {(
          [
            { id: 'quran', label: 'Quran Progress' },
            { id: 'adhkar', label: 'Daily Adhkar' },
            { id: 'history', label: 'Prayer History' },
            { id: 'goals', label: 'Learning Goals' },
            { id: 'fasting', label: 'Fasting' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Quran Reading Tracker */}
      {tab === 'quran' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleLogQuran}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 h-fit"
          >
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Log Quran Reading
            </h2>
            <div>
              <label htmlFor="quran-surah" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Surah
              </label>
              <select
                id="quran-surah"
                value={surahNum}
                onChange={(e) => {
                  const num = Number(e.target.value);
                  setSurahNum(num);
                  setAyahNum(1);
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {SURAHS.map((s) => (
                  <option key={s.number} value={s.number}>
                    {s.number}. {s.name} ({s.ayahs} ayahs)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="quran-ayah" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Ayah reached
                </label>
                <input
                  id="quran-ayah"
                  type="number"
                  min={1}
                  max={selectedSurah.ayahs}
                  value={ayahNum}
                  onChange={(e) => setAyahNum(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="quran-pages" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Pages read
                </label>
                <input
                  id="quran-pages"
                  type="number"
                  min={0}
                  step="0.5"
                  value={pagesRead}
                  onChange={(e) => setPagesRead(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label htmlFor="quran-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Date
              </label>
              <input
                id="quran-date"
                type="date"
                value={quranDate}
                onChange={(e) => setQuranDate(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="quran-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Notes or reflection (optional)
              </label>
              <textarea
                id="quran-notes"
                rows={2}
                value={quranNotes}
                onChange={(e) => setQuranNotes(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Save Quran Progress
            </button>
          </form>

          <div className="lg:col-span-2 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Latest Position</p>
                <p className="mt-1 text-base font-semibold text-slate-900 dark:text-slate-50">
                  {latestQuran
                    ? `${latestQuran.surahNumber}. ${latestQuran.surahName} · Ayah ${latestQuran.ayahNumber}`
                    : 'Not logged yet'}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">Total Pages Logged</p>
                <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-50">
                  {totalPagesRead}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                  Reading Log
                </h2>
              </div>
              {quranLogs.length === 0 ? (
                <div className="px-6 py-10 text-center">
                  <BookOpen className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600" />
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                    Log your Surah and Ayah progress to pick up right where you left off.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {quranLogs.map((entry) => (
                    <li key={entry.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          Surah {entry.surahNumber}. {entry.surahName} — Ayah {entry.ayahNumber}
                        </p>
                        {entry.notes && (
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            {entry.notes}
                          </p>
                        )}
                        <p className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400">
                          {entry.date} · {entry.pagesRead} pages
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteQuranLog(entry.id)}
                        aria-label="Delete Quran log"
                        className="p-1.5 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Daily Adhkar Checklist */}
      {tab === 'adhkar' && (
        <div className="space-y-4">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                  Daily Adhkar Checklist
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {todayStr} · {completedAdhkarSet.size} / {allAdhkar.length} completed today
                </p>
              </div>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {allAdhkar.map((item) => {
                const done = completedAdhkarSet.has(item.id);
                return (
                  <li key={item.id} className="px-5 py-3.5">
                    <button
                      type="button"
                      onClick={() => void onToggleAdhkarItem(todayStr, item.id)}
                      className="flex w-full items-center justify-between gap-3 text-left"
                    >
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium ${
                            done
                              ? 'line-through text-slate-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {item.timing}
                        </p>
                      </div>
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                          done
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-700 text-transparent'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <form
            onSubmit={handleAddCustomAdhkar}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              value={newAdhkarTitle}
              onChange={(e) => setNewAdhkarTitle(e.target.value)}
              placeholder="Add custom dhikr or dua..."
              aria-label="Custom adhkar title"
              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
            <select
              value={newAdhkarTiming}
              onChange={(e) => setNewAdhkarTiming(e.target.value)}
              aria-label="Custom adhkar timing"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="Morning">Morning</option>
              <option value="Evening">Evening</option>
              <option value="After Salah">After Salah</option>
              <option value="Daily">Daily</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-medium text-white dark:text-slate-900"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </form>
        </div>
      )}

      {/* Prayer History */}
      {tab === 'history' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              10-Day Prayer History
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any cell to record or update completed prayers.
            </p>
          </div>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="px-5 py-3 font-medium">Date</th>
                {PRAYER_NAMES.map((p) => (
                  <th key={p.id} className="px-3 py-3 text-center font-medium">
                    {p.label}
                  </th>
                ))}
                <th className="px-5 py-3 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentDates.map((dateStr) => {
                const log = prayerLogs.find((l) => l.id === dateStr);
                const count = PRAYER_NAMES.filter((p) => log?.completed[p.id]).length;
                return (
                  <tr key={dateStr}>
                    <td className="px-5 py-3 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {dateStr === todayStr ? `${dateStr} (Today)` : dateStr}
                    </td>
                    {PRAYER_NAMES.map((p) => {
                      const done = Boolean(log?.completed[p.id]);
                      return (
                        <td key={p.id} className="px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => void onTogglePrayerCompleted(dateStr, p.id)}
                            aria-label={`${p.label} on ${dateStr}: ${done ? 'Prayed' : 'Not logged'}`}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${
                              done
                                ? 'border-emerald-600 bg-emerald-600 text-white'
                                : 'border-slate-200 dark:border-slate-700 text-slate-300 dark:text-slate-600 hover:border-blue-500'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      );
                    })}
                    <td className="px-5 py-3 text-right font-mono text-xs text-slate-600 dark:text-slate-400">
                      {count} / 5
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      {/* Personal Islamic Learning Goals */}
      {tab === 'goals' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddIslamicGoal}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
          >
            <input
              type="text"
              value={goalTitle}
              onChange={(e) => setGoalTitle(e.target.value)}
              placeholder="e.g., Memorise Surah Al-Mulk"
              aria-label="Islamic learning goal"
              className="sm:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
            <select
              value={goalCategory}
              onChange={(e) => setGoalCategory(e.target.value)}
              aria-label="Learning goal category"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="Memorisation">Memorisation</option>
              <option value="Tafsir">Tafsir</option>
              <option value="Seerah & History">Seerah & History</option>
              <option value="Arabic">Arabic</option>
              <option value="Fiqh">Fiqh</option>
            </select>
            <div className="flex gap-2">
              <input
                type="date"
                value={goalTarget}
                onChange={(e) => setGoalTarget(e.target.value)}
                aria-label="Target date"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 shrink-0"
              >
                Add
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {islamicGoals.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No Islamic learning goals added yet.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {islamicGoals.map((g) => (
                  <li key={g.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <button
                      type="button"
                      onClick={() => void onToggleIslamicGoal(g.id)}
                      className="flex items-center gap-3 min-w-0 text-left flex-1"
                    >
                      {g.completed ? (
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Circle className="h-5 w-5 shrink-0 text-slate-400" />
                      )}
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-medium truncate ${
                            g.completed
                              ? 'line-through text-slate-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {g.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {g.category}
                          {g.targetDate ? ` · Target ${g.targetDate}` : ''}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteIslamicGoal(g.id)}
                      aria-label={`Delete "${g.title}"`}
                      className="p-1.5 text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Optional Fasting Tracker */}
      {tab === 'fasting' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleLogFast}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 h-fit"
          >
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Log Fasting Day (Optional)
            </h2>
            <div>
              <label htmlFor="fast-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Date
              </label>
              <input
                id="fast-date"
                type="date"
                value={fastDate}
                onChange={(e) => setFastDate(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="fast-kind" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Type
              </label>
              <select
                id="fast-kind"
                value={fastKind}
                onChange={(e) => setFastKind(e.target.value as 'sunnah' | 'ramadan' | 'voluntary')}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="sunnah">Sunnah (Mon/Thu / White Days)</option>
                <option value="ramadan">Ramadan</option>
                <option value="voluntary">Voluntary / Makeup</option>
              </select>
            </div>
            <div>
              <label htmlFor="fast-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Notes (optional)
              </label>
              <input
                id="fast-notes"
                type="text"
                value={fastNotes}
                onChange={(e) => setFastNotes(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Record Fast
            </button>
          </form>

          <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                Recorded Fasts
              </h2>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                {fastingLogs.length} days logged
              </span>
            </div>
            {fastingLogs.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                No fasts recorded yet. All entries remain private on this device.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {[...fastingLogs]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((f) => (
                    <li key={f.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 capitalize">
                          {f.kind} Fast
                        </p>
                        <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                          {f.date}
                          {f.notes ? ` · ${f.notes}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteFastingLog(f.date)}
                        aria-label={`Delete fasting log for ${f.date}`}
                        className="p-1.5 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
