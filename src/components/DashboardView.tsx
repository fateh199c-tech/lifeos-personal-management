import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Moon,
  Plus,
  SlidersHorizontal,
  StickyNote,
  Target,
  Wallet,
  X,
} from 'lucide-react';
import type {
  DashboardWidgetId,
  LifeOSDataSnapshot,
  NavSection,
  PrayerName,
  UserPreferences,
} from '../types/lifeos';
import {
  computeHabitOverview,
  computeMonthlyFinanceSummary,
  computeStudyProgress,
  formatCurrency,
  formatDurationMinutes,
  getDailyPriorities,
  getGreeting,
  getTodayTasks,
  getUpcomingDeadlines,
  isHabitCompletedOnDate,
  isHabitDueOnDate,
  toISODateString,
} from '../utils/lifeosLogic';
import {
  calculateDailyPrayerTimes,
  formatCountdownMs,
  formatPrayerClock,
  getNextPrayer,
  PRAYER_NAMES,
} from '../utils/prayerTimes';
import type { QuickAddTab } from './QuickAddModal';

interface DashboardViewProps {
  data: LifeOSDataSnapshot;
  onNavigate: (section: NavSection) => void;
  onOpenQuickAdd: (initialTab?: QuickAddTab) => void;
  onToggleTask: (id: string) => Promise<void>;
  onToggleHabitToday: (habitId: string, dateStr: string) => Promise<void>;
  onTogglePrayerCompleted: (dateStr: string, prayer: PrayerName) => Promise<void>;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
}

const ALL_WIDGETS: { id: DashboardWidgetId; label: string; description: string }[] = [
  { id: 'quickAccess', label: 'Quick Access', description: 'One-tap capture and module shortcuts' },
  { id: 'nextPrayer', label: 'Prayer Schedule & Countdown', description: 'Next prayer countdown and 5-prayer log' },
  { id: 'todayTasks', label: "Today's Tasks", description: 'Tasks scheduled for today' },
  { id: 'priorities', label: 'Daily Priorities', description: 'High-priority pending tasks' },
  { id: 'habits', label: 'Habits Today', description: 'Daily and weekly habits due today' },
  { id: 'study', label: 'Study Progress', description: 'Subjects, topics mastered, and assignments' },
  { id: 'finance', label: 'Monthly Finance', description: 'Income, expenses, and net balance' },
  { id: 'deadlines', label: 'Upcoming Deadlines', description: 'Tasks, exams, assignments, events, and goals' },
];

const DEFAULT_WIDGET_ORDER: DashboardWidgetId[] = [
  'quickAccess',
  'nextPrayer',
  'todayTasks',
  'priorities',
  'habits',
  'study',
  'finance',
  'deadlines',
];

export const DashboardView: React.FC<DashboardViewProps> = ({
  data,
  onNavigate,
  onOpenQuickAdd,
  onToggleTask,
  onToggleHabitToday,
  onTogglePrayerCompleted,
  onUpdatePreferences,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [customizeOpen, setCustomizeOpen] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const todayStr = toISODateString(now);
  const currentMonth = todayStr.slice(0, 7);
  const formattedDate = now.toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const greeting = getGreeting(now.getHours(), data.preferences.displayName);
  const todayTasks = getTodayTasks(data.tasks, todayStr);
  const completedTodayTasks = todayTasks.filter((t) => t.completed).length;
  const dailyPriorities = getDailyPriorities(data.tasks, todayStr);
  const habitOverview = computeHabitOverview(data.habits, todayStr);
  const dueHabitsToday = data.habits.filter((h) => isHabitDueOnDate(h, todayStr));
  const studyProgress = computeStudyProgress(
    data.subjects,
    data.topics,
    data.studySessions,
    todayStr
  );
  const pendingAssignments = data.assignments.filter((a) => !a.completed).length;
  const upcomingDeadlines = getUpcomingDeadlines(
    {
      tasks: data.tasks,
      subjects: data.subjects,
      assignments: data.assignments,
      goals: data.goals,
      projects: data.projects,
      calendarEvents: data.calendarEvents,
    },
    todayStr,
    8
  );

  const currency = data.preferences.currency || 'PKR';
  const monthlyFinance = useMemo(
    () => computeMonthlyFinanceSummary(data.transactions, data.budgets, currentMonth),
    [data.transactions, data.budgets, currentMonth]
  );

  const todayPrayerSchedule = useMemo(
    () =>
      calculateDailyPrayerTimes(
        now,
        data.preferences.prayerLocation,
        data.preferences.prayerMethod,
        data.preferences.prayerMadhab
      ),
    [
      todayStr,
      data.preferences.prayerLocation,
      data.preferences.prayerMethod,
      data.preferences.prayerMadhab,
    ]
  );

  const nextPrayer = useMemo(
    () =>
      getNextPrayer(
        now,
        data.preferences.prayerLocation,
        data.preferences.prayerMethod,
        data.preferences.prayerMadhab
      ),
    [
      now,
      data.preferences.prayerLocation,
      data.preferences.prayerMethod,
      data.preferences.prayerMadhab,
    ]
  );

  const todayPrayerLog = data.prayerLogs.find((p) => p.id === todayStr);
  const prayersCompletedCount = todayPrayerLog
    ? PRAYER_NAMES.filter((p) => todayPrayerLog.completed[p.id]).length
    : 0;

  const activeWidgets =
    data.preferences.dashboardWidgets && data.preferences.dashboardWidgets.length > 0
      ? data.preferences.dashboardWidgets
      : DEFAULT_WIDGET_ORDER;

  const toggleWidget = async (id: DashboardWidgetId) => {
    const exists = activeWidgets.includes(id);
    const next = exists ? activeWidgets.filter((w) => w !== id) : [...activeWidgets, id];
    await onUpdatePreferences({ dashboardWidgets: next });
  };

  const moveWidget = async (id: DashboardWidgetId, direction: -1 | 1) => {
    const index = activeWidgets.indexOf(id);
    if (index === -1) return;
    const target = index + direction;
    if (target < 0 || target >= activeWidgets.length) return;
    const next = [...activeWidgets];
    [next[index], next[target]] = [next[target], next[index]];
    await onUpdatePreferences({ dashboardWidgets: next });
  };

  const renderWidget = (widgetId: DashboardWidgetId) => {
    switch (widgetId) {
      case 'quickAccess':
        return (
          <section
            key="quickAccess"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
          >
            <div className="flex items-center justify-between mb-3.5">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                Quick Access
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Fast capture & shortcuts
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              <button
                type="button"
                onClick={() => onOpenQuickAdd('task')}
                className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-3 py-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Plus className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="truncate">Quick Task</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenQuickAdd('finance')}
                className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-3 py-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Wallet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate">Log Expense</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenQuickAdd('note')}
                className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-3 py-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <StickyNote className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="truncate">Quick Note</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('prayer')}
                className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-3 py-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Clock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="truncate">Prayer Times</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('islamic')}
                className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-3 py-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Moon className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
                <span className="truncate">Islamic Tracker</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-3 py-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <Calendar className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
                <span className="truncate">Calendar</span>
              </button>
            </div>
          </section>
        );

      case 'nextPrayer':
        return (
          <section
            key="nextPrayer"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                  Prayer Schedule
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {data.preferences.prayerLocation.city}, {data.preferences.prayerLocation.country}
                  {!data.preferences.prayerLocation.configured && ' (Default location — update in Prayer Times)'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('prayer')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                <span>Manage Alarms</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-4 py-3">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Next Prayer{nextPrayer.isTomorrow ? ' (Tomorrow)' : ''}
                  </p>
                  <p className="mt-0.5 text-lg font-semibold text-slate-900 dark:text-slate-50">
                    {nextPrayer.label}{' '}
                    <span className="font-mono text-sm font-normal text-slate-500 dark:text-slate-400">
                      at {formatPrayerClock(nextPrayer.time)}
                    </span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Time Remaining</p>
                  <p className="mt-0.5 font-mono text-xl font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                    {formatCountdownMs(nextPrayer.remainingMs)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {PRAYER_NAMES.map((p) => {
                  const done = Boolean(todayPrayerLog?.completed[p.id]);
                  const isNext = !nextPrayer.isTomorrow && nextPrayer.prayer === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => void onTogglePrayerCompleted(todayStr, p.id)}
                      className={`flex flex-col items-start rounded-lg border px-3 py-2.5 text-left transition-colors ${
                        done
                          ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30'
                          : isNext
                            ? 'border-blue-300 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30'
                            : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {p.label}
                        </span>
                        {done ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <Circle className="h-3.5 w-3.5 text-slate-300 dark:text-slate-600 shrink-0" />
                        )}
                      </div>
                      <span className="mt-1 font-mono text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                        {formatPrayerClock(todayPrayerSchedule[p.id])}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        );

      case 'todayTasks':
        return (
          <section
            key="todayTasks"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                Today&apos;s Tasks
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                <span>Open Planner</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {todayTasks.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  No tasks scheduled for today.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenQuickAdd('task')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Schedule a task</span>
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {todayTasks.map((task) => (
                  <li key={task.id} className="flex items-center gap-3 px-5 py-3.5">
                    <button
                      type="button"
                      onClick={() => void onToggleTask(task.id)}
                      aria-label={
                        task.completed
                          ? `Mark "${task.title}" as pending`
                          : `Mark "${task.title}" as completed`
                      }
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                    >
                      {task.completed ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <Circle className="h-5 w-5" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium truncate ${
                          task.completed
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
                        <span
                          className={
                            task.priority === 'high'
                              ? 'font-medium text-red-600 dark:text-red-400'
                              : task.priority === 'medium'
                                ? 'font-medium text-amber-600 dark:text-amber-400'
                                : ''
                          }
                        >
                          {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)} priority
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{task.category}</span>
                        {task.dueTime && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{task.dueTime}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );

      case 'priorities':
        return (
          <section
            key="priorities"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                Daily Priorities
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                {dailyPriorities.length} high priority
              </span>
            </div>

            {dailyPriorities.length === 0 ? (
              <div className="px-5 py-7 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  No pending high-priority tasks for today or earlier.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {dailyPriorities.map((task) => (
                  <li key={task.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => void onToggleTask(task.id)}
                        aria-label={`Complete priority task "${task.title}"`}
                        className="flex h-6 w-6 shrink-0 items-center justify-center text-slate-400 hover:text-blue-600"
                      >
                        <Circle className="h-5 w-5" />
                      </button>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {task.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {task.dueDate < todayStr ? `Overdue (${task.dueDate})` : 'Due today'}
                          {' · '}
                          {task.category}
                        </p>
                      </div>
                    </div>
                    {task.dueTime && (
                      <span className="font-mono text-xs text-slate-500 dark:text-slate-400 shrink-0">
                        {task.dueTime}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );

      case 'habits':
        return (
          <section
            key="habits"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div className="flex items-center gap-2">
                <Target className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                  Habits Today
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('habits')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                <span>View All</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {dueHabitsToday.length === 0 ? (
              <div className="px-5 py-7 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  No habits due today.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('habits')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create Habit</span>
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {dueHabitsToday.map((habit) => {
                  const done = isHabitCompletedOnDate(habit, todayStr);
                  return (
                    <li key={habit.id} className="px-5 py-3">
                      <button
                        type="button"
                        onClick={() => void onToggleHabitToday(habit.id, todayStr)}
                        className="flex w-full items-center justify-between gap-3 text-left min-h-[36px]"
                      >
                        <span
                          className={`text-sm font-medium truncate ${
                            done
                              ? 'text-slate-400 dark:text-slate-500 line-through'
                              : 'text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {habit.title}
                        </span>
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                            done
                              ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500'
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
            )}
          </section>
        );

      case 'study':
        return (
          <section
            key="study"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                  Study Progress
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('study')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                <span>Study Centre</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {data.subjects.length === 0 ? (
              <div className="px-5 py-7 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  No subjects added yet. Create subjects to track topics, assignments, and exams.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('study')}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Subject</span>
                </button>
              </div>
            ) : (
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Subjects</p>
                    <p className="mt-1 font-mono text-lg font-semibold text-slate-900 dark:text-slate-50">
                      {studyProgress.subjectCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Topics Mastered</p>
                    <p className="mt-1 font-mono text-lg font-semibold text-slate-900 dark:text-slate-50">
                      {studyProgress.completedTopics} / {studyProgress.totalTopics}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Revisions Due</p>
                    <p className="mt-1 font-mono text-lg font-semibold text-slate-900 dark:text-slate-50">
                      {studyProgress.pendingRevisions}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Pending Assignments</p>
                    <p className="mt-1 font-mono text-lg font-semibold text-slate-900 dark:text-slate-50">
                      {pendingAssignments}
                    </p>
                  </div>
                </div>

                <ul className="space-y-3">
                  {data.subjects.slice(0, 4).map((subject) => {
                    const subjTopics = data.topics.filter((t) => t.subjectId === subject.id);
                    const done = subjTopics.filter((t) => t.completed).length;
                    const subjMinutes = data.studySessions
                      .filter((s) => s.subjectId === subject.id)
                      .reduce((sum, s) => sum + s.durationMinutes, 0);
                    const pct = subjTopics.length > 0 ? Math.round((done / subjTopics.length) * 100) : 0;

                    return (
                      <li key={subject.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                            {subject.name}
                          </span>
                          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 shrink-0">
                            {done}/{subjTopics.length} topics · {formatDurationMinutes(subjMinutes)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-blue-600 dark:bg-blue-500 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>
        );

      case 'finance':
        return (
          <section
            key="finance"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div className="flex items-center gap-2">
                <Wallet className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                  Monthly Finance ({currentMonth})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('finance')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                <span>Open Finance</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Income</p>
                <p className="mt-1 font-mono text-lg font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {formatCurrency(monthlyFinance.totalIncome, currency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Expenses</p>
                <p className="mt-1 font-mono text-lg font-semibold text-red-700 dark:text-red-400 tabular-nums">
                  {formatCurrency(monthlyFinance.totalExpense, currency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Net Balance</p>
                <p className="mt-1 font-mono text-lg font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
                  {formatCurrency(monthlyFinance.netBalance, currency)}
                </p>
              </div>
            </div>
          </section>
        );

      case 'deadlines':
        return (
          <section
            key="deadlines"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                  Upcoming Deadlines & Events
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
              >
                <span>Calendar</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {upcomingDeadlines.length === 0 ? (
              <div className="px-5 py-7 text-center">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  No upcoming tasks, exams, assignments, events, or deadlines.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {upcomingDeadlines.map((item) => {
                  const statusLabel =
                    item.daysLeft < 0
                      ? `${Math.abs(item.daysLeft)}d overdue`
                      : item.daysLeft === 0
                        ? 'Due today'
                        : item.daysLeft === 1
                          ? 'Tomorrow'
                          : `In ${item.daysLeft} days`;

                  const statusClass =
                    item.daysLeft < 0
                      ? 'text-red-600 dark:text-red-400 font-medium'
                      : item.daysLeft <= 2
                        ? 'text-amber-600 dark:text-amber-400 font-medium'
                        : 'text-slate-500 dark:text-slate-400';

                  return (
                    <li key={item.id} className="px-5 py-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            <span className="capitalize">{item.kind}</span>
                            {item.subtitle ? ` · ${item.subtitle}` : ''}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className={`text-xs font-mono ${statusClass}`}>{statusLabel}</p>
                          <p className="mt-0.5 text-[11px] font-mono text-slate-400 dark:text-slate-500">
                            {item.date}
                          </p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Date */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 font-mono">
            {formattedDate}
          </p>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            {greeting}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Your private daily workspace—all summaries reflect your actual local records.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setCustomizeOpen((v) => !v)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span>Customize Widgets</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenQuickAdd('task')}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Quick Add</span>
          </button>
        </div>
      </div>

      {/* Simple Initial Setup Guide */}
      {!data.preferences.onboardingDismissed && (
        <section className="rounded-xl border border-blue-200 dark:border-blue-900/70 bg-blue-50/60 dark:bg-blue-950/30 p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                Welcome to LifeOS — Personalize Your Offline Workspace
              </h2>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                Everything you save stays privately in IndexedDB on this device. For the best daily experience, confirm your prayer city, currency ({currency}), and greeting name.
              </p>
              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('prayer')}
                  className="inline-flex min-h-[34px] items-center rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                >
                  Configure Prayer Location
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('settings')}
                  className="inline-flex min-h-[34px] items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Preferences & Currency
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void onUpdatePreferences({ onboardingDismissed: true })}
              aria-label="Dismiss welcome guide"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-white/70 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </section>
      )}

      {/* Customize Widgets Drawer */}
      {customizeOpen && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                Customize Dashboard Widgets
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Show, hide, or reorder sections on your dashboard.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void onUpdatePreferences({ dashboardWidgets: DEFAULT_WIDGET_ORDER })}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                Reset Default
              </button>
              <button
                type="button"
                onClick={() => setCustomizeOpen(false)}
                aria-label="Close widget customization"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {ALL_WIDGETS.map((w) => {
              const enabled = activeWidgets.includes(w.id);
              const idx = activeWidgets.indexOf(w.id);
              return (
                <div
                  key={w.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 px-3.5 py-2.5"
                >
                  <label className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={() => void toggleWidget(w.id)}
                      className="h-4 w-4 rounded border-slate-300"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {w.label}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {w.description}
                      </p>
                    </div>
                  </label>
                  {enabled && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx <= 0}
                        onClick={() => void moveWidget(w.id, -1)}
                        aria-label={`Move ${w.label} up`}
                        className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx >= activeWidgets.length - 1}
                        onClick={() => void moveWidget(w.id, 1)}
                        aria-label={`Move ${w.label} down`}
                        className="flex h-7 w-7 items-center justify-center rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Daily Progress Summary Strip */}
      <section aria-labelledby="daily-summary-heading">
        <h2 id="daily-summary-heading" className="sr-only">
          Daily progress summary
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Today&apos;s Tasks</p>
            <p className="mt-2 font-mono text-lg sm:text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
              {completedTodayTasks} / {todayTasks.length}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {todayTasks.length === 0
                ? 'No tasks scheduled today'
                : `${todayTasks.length - completedTodayTasks} remaining`}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Next Prayer</p>
            <p className="mt-2 font-mono text-lg sm:text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
              {nextPrayer.label} · {formatPrayerClock(nextPrayer.time)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {prayersCompletedCount}/5 logged today
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Habits & Study</p>
            <p className="mt-2 font-mono text-lg sm:text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums">
              {habitOverview.completedTodayCount} / {habitOverview.dueTodayCount}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {formatDurationMinutes(studyProgress.todayMinutes)} studied today
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Month Net ({currency})</p>
            <p className="mt-2 font-mono text-lg sm:text-2xl font-semibold text-slate-900 dark:text-slate-50 tabular-nums truncate">
              {formatCurrency(monthlyFinance.netBalance, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {upcomingDeadlines.length} upcoming deadlines
            </p>
          </div>
        </div>
      </section>

      {/* Customizable Widgets Stack */}
      {activeWidgets.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-400">
            All dashboard widgets are hidden. Use <strong>Customize Widgets</strong> above to enable widgets.
          </p>
        </div>
      ) : (
        <div className="space-y-6">{activeWidgets.map((widgetId) => renderWidget(widgetId))}</div>
      )}
    </div>
  );
};
