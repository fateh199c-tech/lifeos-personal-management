import React, { useMemo, useState } from 'react';
import { Check, Plus, Target, Trash2 } from 'lucide-react';
import type { GoalItem, HabitFrequency, HabitItem } from '../types/lifeos';
import {
  addDays,
  computeHabitDailyRates,
  computeHabitStreak,
  daysUntil,
  isHabitCompletedOnDate,
  isHabitDueOnDate,
  toISODateString,
} from '../utils/lifeosLogic';

interface GoalsHabitsViewProps {
  goals: GoalItem[];
  habits: HabitItem[];
  onSaveGoal: (input: Omit<GoalItem, 'id' | 'createdAt'> & { id?: string }) => Promise<void>;
  onDeleteGoal: (id: string) => Promise<void>;
  onSaveHabit: (
    input: Omit<HabitItem, 'id' | 'createdAt' | 'completedDates'> & {
      id?: string;
      completedDates?: string[];
    }
  ) => Promise<void>;
  onToggleHabitDate: (habitId: string, dateStr: string) => Promise<void>;
  onDeleteHabit: (id: string) => Promise<void>;
}

const WEEKDAYS = [
  { idx: 1, label: 'Mon' },
  { idx: 2, label: 'Tue' },
  { idx: 3, label: 'Wed' },
  { idx: 4, label: 'Thu' },
  { idx: 5, label: 'Fri' },
  { idx: 6, label: 'Sat' },
  { idx: 0, label: 'Sun' },
];

export const GoalsHabitsView: React.FC<GoalsHabitsViewProps> = ({
  goals,
  habits,
  onSaveGoal,
  onDeleteGoal,
  onSaveHabit,
  onToggleHabitDate,
  onDeleteHabit,
}) => {
  const todayStr = toISODateString(new Date());
  const [sectionTab, setSectionTab] = useState<'habits' | 'goals'>('habits');

  // Habit creation state
  const [habitFormOpen, setHabitFormOpen] = useState(false);
  const [habitTitle, setHabitTitle] = useState('');
  const [habitFrequency, setHabitFrequency] = useState<HabitFrequency>('daily');
  const [habitDays, setHabitDays] = useState<number[]>([1, 3, 5]);
  const [habitError, setHabitError] = useState<string | null>(null);

  // Goal creation state
  const [goalFormOpen, setGoalFormOpen] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDesc, setGoalDesc] = useState('');
  const [goalCategory, setGoalCategory] = useState('Personal');
  const [goalTargetDate, setGoalTargetDate] = useState(addDays(todayStr, 30));
  const [goalProgress, setGoalProgress] = useState(0);
  const [goalError, setGoalError] = useState<string | null>(null);

  const recentDays = useMemo(() => {
    const arr: string[] = [];
    for (let i = 13; i >= 0; i--) {
      arr.push(addDays(todayStr, -i));
    }
    return arr;
  }, [todayStr]);

  const dailyRates = useMemo(
    () => computeHabitDailyRates(habits, todayStr, 14),
    [habits, todayStr]
  );

  const handleCreateHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitTitle.trim()) {
      setHabitError('Please enter a habit name.');
      return;
    }
    if (habitFrequency === 'weekly' && habitDays.length === 0) {
      setHabitError('Select at least one day of the week.');
      return;
    }
    await onSaveHabit({
      title: habitTitle.trim(),
      frequency: habitFrequency,
      targetDaysOfWeek: habitFrequency === 'weekly' ? habitDays : undefined,
    });
    setHabitTitle('');
    setHabitFrequency('daily');
    setHabitError(null);
    setHabitFormOpen(false);
  };

  const toggleWeekday = (idx: number) => {
    setHabitDays((prev) =>
      prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx]
    );
  };

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) {
      setGoalError('Please enter a goal title.');
      return;
    }
    if (!goalTargetDate) {
      setGoalError('Please select a target date.');
      return;
    }
    await onSaveGoal({
      title: goalTitle.trim(),
      description: goalDesc.trim() || undefined,
      category: goalCategory.trim() || 'Personal',
      targetDate: goalTargetDate,
      progress: goalProgress,
      completed: goalProgress >= 100,
    });
    setGoalTitle('');
    setGoalDesc('');
    setGoalProgress(0);
    setGoalError(null);
    setGoalFormOpen(false);
  };

  const handleGoalProgressChange = async (goal: GoalItem, nextProgress: number) => {
    await onSaveGoal({
      id: goal.id,
      title: goal.title,
      description: goal.description,
      category: goal.category,
      targetDate: goal.targetDate,
      progress: nextProgress,
      completed: nextProgress >= 100,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Goals & Habits
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Build consistent daily and weekly habits and track long-term personal goals.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSectionTab('habits');
              setHabitFormOpen(true);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>New Habit</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSectionTab('goals');
              setGoalFormOpen(true);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>New Goal</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={sectionTab === 'habits'}
          onClick={() => setSectionTab('habits')}
          className={`rounded-md px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
            sectionTab === 'habits'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          Habits ({habits.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={sectionTab === 'goals'}
          onClick={() => setSectionTab('goals')}
          className={`rounded-md px-4 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
            sectionTab === 'goals'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
          }`}
        >
          Personal Goals ({goals.length})
        </button>
      </div>

      {/* Habit Form */}
      {habitFormOpen && sectionTab === 'habits' && (
        <form
          onSubmit={handleCreateHabit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Create Habit
          </h2>
          {habitError && (
            <p className="rounded-lg bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">
              {habitError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="habit-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Habit name
              </label>
              <input
                id="habit-title"
                type="text"
                value={habitTitle}
                onChange={(e) => setHabitTitle(e.target.value)}
                placeholder="e.g., Morning reading 20 mins"
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="habit-frequency" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Frequency
              </label>
              <select
                id="habit-frequency"
                value={habitFrequency}
                onChange={(e) => setHabitFrequency(e.target.value as HabitFrequency)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Specific days each week</option>
              </select>
            </div>
          </div>

          {habitFrequency === 'weekly' && (
            <div>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                Select target days
              </p>
              <div className="flex flex-wrap gap-2">
                {WEEKDAYS.map((d) => {
                  const active = habitDays.includes(d.idx);
                  return (
                    <button
                      key={d.idx}
                      type="button"
                      onClick={() => toggleWeekday(d.idx)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors ${
                        active
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setHabitFormOpen(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Save Habit
            </button>
          </div>
        </form>
      )}

      {/* Goal Form */}
      {goalFormOpen && sectionTab === 'goals' && (
        <form
          onSubmit={handleCreateGoal}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Create Personal Goal
          </h2>
          {goalError && (
            <p className="rounded-lg bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">
              {goalError}
            </p>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="goal-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Goal title
              </label>
              <input
                id="goal-title"
                type="text"
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="e.g., Run 50km this month"
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="goal-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Category
              </label>
              <input
                id="goal-category"
                type="text"
                value={goalCategory}
                onChange={(e) => setGoalCategory(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="goal-target-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Target date
              </label>
              <input
                id="goal-target-date"
                type="date"
                value={goalTargetDate}
                onChange={(e) => setGoalTargetDate(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="goal-desc" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Description (optional)
              </label>
              <textarea
                id="goal-desc"
                rows={2}
                value={goalDesc}
                onChange={(e) => setGoalDesc(e.target.value)}
                placeholder="Milestones or motivation..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="goal-progress" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Initial progress: <span className="font-mono">{goalProgress}%</span>
              </label>
              <input
                id="goal-progress"
                type="range"
                min={0}
                max={100}
                step={5}
                value={goalProgress}
                onChange={(e) => setGoalProgress(Number(e.target.value))}
                className="mt-2 w-full accent-blue-600"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setGoalFormOpen(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Save Goal
            </button>
          </div>
        </form>
      )}

      {/* Habits Section */}
      {sectionTab === 'habits' && (
        <>
          {habits.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-12 text-center">
              <Target className="mx-auto h-8 w-8 text-slate-300 dark:text-slate-600" />
              <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-200">
                No habits tracked yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Create daily or weekly habits and view your historical check-in consistency.
              </p>
              <button
                type="button"
                onClick={() => setHabitFormOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create First Habit</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* 14-day Daily Habit Completion Chart */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                    14-Day Habit Completion Rate
                  </h2>
                  <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    Real daily check-ins
                  </span>
                </div>
                <div className="grid grid-cols-14 gap-1.5 items-end h-24 pt-2">
                  {dailyRates.map((d) => (
                    <div key={d.date} className="flex flex-col items-center gap-1">
                      <div className="flex h-16 w-full items-end justify-center">
                        <div
                          title={`${d.date}: ${d.completed}/${d.due} (${d.rate}%)`}
                          className={`w-full max-w-[18px] rounded-t transition-all ${
                            d.rate > 0
                              ? 'bg-emerald-600 dark:bg-emerald-500'
                              : 'bg-slate-200 dark:bg-slate-800'
                          }`}
                          style={{ height: `${Math.max(4, Math.round((d.rate / 100) * 60))}px` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        {d.date.slice(-2)}
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {habits.map((habit) => {
                const doneToday = isHabitCompletedOnDate(habit, todayStr);
                const dueToday = isHabitDueOnDate(habit, todayStr);
                const streak = computeHabitStreak(habit, todayStr);

                return (
                  <section
                    key={habit.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() => void onToggleHabitDate(habit.id, todayStr)}
                          aria-label={
                            doneToday
                              ? `Unmark "${habit.title}" for today`
                              : `Mark "${habit.title}" complete for today`
                          }
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                            doneToday
                              ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500'
                              : 'border-slate-300 dark:border-slate-700 text-slate-400 hover:border-blue-600'
                          }`}
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <div className="min-w-0">
                          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50 truncate">
                            {habit.title}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            <span className="capitalize">{habit.frequency}</span>
                            {' · '}
                            <span className="font-mono">{streak} streak</span>
                            {' · '}
                            <span className="font-mono">{habit.completedDates.length} total check-ins</span>
                            {!dueToday && ' · Not scheduled today'}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => void onDeleteHabit(habit.id)}
                        aria-label={`Delete habit "${habit.title}"`}
                        className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div>
                      <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
                        14-day history (click any day to toggle)
                      </p>
                      <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5">
                        {recentDays.map((dateStr) => {
                          const completed = isHabitCompletedOnDate(habit, dateStr);
                          const scheduled = isHabitDueOnDate(habit, dateStr);
                          const dayNum = dateStr.slice(-2);
                          return (
                            <button
                              key={dateStr}
                              type="button"
                              onClick={() => void onToggleHabitDate(habit.id, dateStr)}
                              title={`${dateStr}${completed ? ' — Completed' : scheduled ? ' — Scheduled' : ' — Rest day'}`}
                              aria-label={`${habit.title} on ${dateStr}: ${completed ? 'Completed' : 'Not completed'}`}
                              className={`flex h-9 flex-col items-center justify-center rounded-md border text-[11px] font-mono transition-colors ${
                                completed
                                  ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500'
                                  : scheduled
                                    ? 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 hover:border-blue-500'
                                    : 'border-dashed border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-600'
                              }`}
                            >
                              {dayNum}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Goals Section */}
      {sectionTab === 'goals' && (
        <>
          {goals.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-6 py-12 text-center">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                No personal goals added yet
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Set a measurable personal goal with a target date and track progress over time.
              </p>
              <button
                type="button"
                onClick={() => setGoalFormOpen(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create First Goal</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {goals.map((goal) => {
                const daysLeft = daysUntil(goal.targetDate, todayStr);
                return (
                  <section
                    key={goal.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50 truncate">
                          {goal.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {goal.category}
                          {' · '}
                          <span className="font-mono">Target {goal.targetDate}</span>
                          {' · '}
                          <span
                            className={`font-mono ${
                              !goal.completed && daysLeft < 0
                                ? 'text-red-600 dark:text-red-400 font-medium'
                                : ''
                            }`}
                          >
                            {goal.completed
                              ? 'Completed'
                              : daysLeft < 0
                                ? `${Math.abs(daysLeft)}d overdue`
                                : daysLeft === 0
                                  ? 'Due today'
                                  : `${daysLeft}d left`}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeleteGoal(goal.id)}
                        aria-label={`Delete goal "${goal.title}"`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {goal.description && (
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        {goal.description}
                      </p>
                    )}

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500 dark:text-slate-400">Progress</span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {goal.progress}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={goal.progress}
                        aria-label={`Progress for "${goal.title}"`}
                        onChange={(e) => void handleGoalProgressChange(goal, Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
