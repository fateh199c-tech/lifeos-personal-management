import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  computeHabitDailyRates,
  computeHabitOverview,
  computeHabitStreak,
  computeMonthlyFinanceSummary,
  computeProjectProgress,
  computeStudyProgress,
  daysUntil,
  formatCurrency,
  formatDurationMinutes,
  getDailyPriorities,
  getGreeting,
  getMonthCalendarGrid,
  getNextRecurrenceDate,
  getTodayTasks,
  getUpcomingDeadlines,
  getWeekDates,
  sortTasks,
  validateBackupPayload,
} from './lifeosLogic';
import { calculateDailyPrayerTimes, getNextPrayer } from './prayerTimes';
import type {
  FinanceBudget,
  FinanceTransaction,
  HabitItem,
  ProjectItem,
  StudySession,
  StudySubject,
  StudyTopic,
  TaskItem,
} from '../types/lifeos';

test('date helpers, recurrence, and calendar grid compute accurately', () => {
  const week = getWeekDates('2026-12-11');
  assert.equal(week.length, 7);
  assert.equal(week[0], '2026-12-07');
  assert.equal(week[6], '2026-12-13');
  assert.equal(daysUntil('2026-12-14', '2026-12-11'), 3);
  assert.equal(addDays('2026-12-11', -1), '2026-12-10');

  assert.equal(getNextRecurrenceDate('2026-12-11', 'daily'), '2026-12-12');
  assert.equal(getNextRecurrenceDate('2026-12-11', 'weekly'), '2026-12-18');
  assert.equal(getNextRecurrenceDate('2026-01-31', 'monthly'), '2026-02-28');
  assert.equal(getNextRecurrenceDate('2026-12-11', 'none'), null);

  const grid = getMonthCalendarGrid(2026, 11); // December 2026
  assert.equal(grid.length, 42);
  assert.equal(grid.filter((c) => c.inCurrentMonth).length, 31);
});

test('greeting, duration, and PKR currency formatters work cleanly', () => {
  assert.equal(getGreeting(9, 'Alex'), 'Good morning, Alex');
  assert.equal(getGreeting(14, ''), 'Good afternoon');
  assert.equal(formatDurationMinutes(135), '2h 15m');
  assert.equal(formatCurrency(15000, 'PKR'), 'PKR 15,000');
});

test('task sorting and daily priority filtering follow completion, date, and priority', () => {
  const tasks: TaskItem[] = [
    {
      id: '1',
      title: 'Low task',
      priority: 'low',
      dueDate: '2026-12-11',
      category: 'Personal',
      completed: false,
      createdAt: '2026-12-11T08:00:00Z',
    },
    {
      id: '2',
      title: 'Done high task',
      priority: 'high',
      dueDate: '2026-12-11',
      category: 'Study',
      completed: true,
      createdAt: '2026-12-11T08:00:00Z',
    },
    {
      id: '3',
      title: 'Pending high task',
      priority: 'high',
      dueDate: '2026-12-11',
      dueTime: '09:00',
      category: 'Work',
      completed: false,
      createdAt: '2026-12-11T08:00:00Z',
    },
  ];

  assert.deepEqual(
    sortTasks(tasks).map((t) => t.id),
    ['3', '1', '2']
  );
  assert.equal(getTodayTasks(tasks, '2026-12-11').length, 3);
  assert.deepEqual(
    getDailyPriorities(tasks, '2026-12-11').map((t) => t.id),
    ['3']
  );
});

test('habit overview, streak, and 14-day rate chart handle daily and weekly schedules', () => {
  const habits: HabitItem[] = [
    {
      id: 'h1',
      title: 'Read 20 pages',
      frequency: 'daily',
      completedDates: ['2026-12-09', '2026-12-10', '2026-12-11'],
      createdAt: '2026-12-01T00:00:00Z',
    },
    {
      id: 'h2',
      title: 'Strength training',
      frequency: 'weekly',
      targetDaysOfWeek: [1, 3, 5],
      completedDates: ['2026-12-07', '2026-12-09'],
      createdAt: '2026-12-01T00:00:00Z',
    },
  ];

  const overview = computeHabitOverview(habits, '2026-12-11');
  assert.equal(overview.dueTodayCount, 2);
  assert.equal(overview.completedTodayCount, 1);
  assert.equal(computeHabitStreak(habits[0], '2026-12-11'), 3);

  const rates = computeHabitDailyRates(habits, '2026-12-11', 7);
  assert.equal(rates.length, 7);
  assert.equal(rates[rates.length - 1].rate, 50);
});

test('prayer time calculations return chronological times and next prayer offline', () => {
  const loc = {
    city: 'Karachi',
    country: 'Pakistan',
    latitude: 24.8607,
    longitude: 67.0011,
    configured: true,
  };
  const date = new Date(2026, 11, 11, 10, 0, 0);
  const schedule = calculateDailyPrayerTimes(date, loc, 'Karachi', 'hanafi');
  assert.ok(schedule.fajr < schedule.sunrise);
  assert.ok(schedule.sunrise < schedule.dhuhr);
  assert.ok(schedule.dhuhr < schedule.asr);
  assert.ok(schedule.asr < schedule.maghrib);
  assert.ok(schedule.maghrib < schedule.isha);

  const next = getNextPrayer(date, loc, 'Karachi', 'hanafi');
  assert.ok(['dhuhr', 'asr', 'maghrib', 'isha', 'fajr'].includes(next.prayer));
  assert.ok(next.remainingMs >= 0);
});

test('personal finance monthly summary computes income, expense, net, and budget status', () => {
  const txs: FinanceTransaction[] = [
    { id: '1', type: 'income', amount: 120000, category: 'Salary', date: '2026-12-01', description: 'Pay', createdAt: '' },
    { id: '2', type: 'expense', amount: 18000, category: 'Groceries', date: '2026-12-05', description: 'Market', createdAt: '' },
    { id: '3', type: 'expense', amount: 7000, category: 'Transport', date: '2026-12-06', description: 'Fuel', createdAt: '' },
  ];
  const budgets: FinanceBudget[] = [
    { id: 'Groceries', category: 'Groceries', monthlyLimit: 15000 },
  ];

  const summary = computeMonthlyFinanceSummary(txs, budgets, '2026-12');
  assert.equal(summary.totalIncome, 120000);
  assert.equal(summary.totalExpense, 25000);
  assert.equal(summary.netBalance, 95000);
  assert.equal(summary.budgetStatuses[0].overBudget, true);
  assert.equal(summary.budgetStatuses[0].percent, 120);
});

test('study progress, project progress, deadlines, and v1/v2 backup validation work', () => {
  const subjects: StudySubject[] = [
    { id: 's1', name: 'Calculus', examDate: '2026-12-20', createdAt: '2026-12-01T00:00:00Z' },
  ];
  const topics: StudyTopic[] = [
    { id: 't1', subjectId: 's1', title: 'Integrals', completed: true, revisionDate: '2026-12-12', revisionDone: false, createdAt: '' },
  ];
  const sessions: StudySession[] = [
    { id: 'ss1', subjectId: 's1', date: '2026-12-11', durationMinutes: 50, createdAt: '' },
  ];

  const study = computeStudyProgress(subjects, topics, sessions, '2026-12-11');
  assert.equal(study.completedTopics, 1);
  assert.equal(study.todayMinutes, 50);

  const project: ProjectItem = {
    id: 'p1',
    title: 'Portfolio',
    description: 'Site',
    status: 'active',
    deadline: '2026-12-15',
    tasks: [{ id: 'pt1', title: 'Done', completed: true }],
    createdAt: '',
    updatedAt: '',
  };
  assert.equal(computeProjectProgress(project).percent, 100);
  assert.equal(
    getUpcomingDeadlines({ tasks: [], subjects, goals: [], projects: [project] }, '2026-12-11').length,
    2
  );

  assert.equal(validateBackupPayload(null).valid, false);
  const v1Backup = {
    app: 'LifeOS',
    version: 1,
    exportedAt: '2026-12-11T10:00:00Z',
    data: {
      tasks: [],
      subjects: [],
      topics: [],
      studySessions: [],
      goals: [],
      habits: [],
      notes: [],
      projects: [],
      preferences: { id: 'preferences', displayName: '', theme: 'light' },
    },
  };
  assert.equal(validateBackupPayload(v1Backup).valid, true);
});
