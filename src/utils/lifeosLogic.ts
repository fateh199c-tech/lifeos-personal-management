import type {
  CalendarEvent,
  FinanceBudget,
  FinanceTransaction,
  GoalItem,
  HabitItem,
  LifeOSBackupFile,
  Priority,
  ProjectItem,
  StudyAssignment,
  StudySession,
  StudySubject,
  StudyTopic,
  TaskItem,
  TaskRecurrence,
} from '../types/lifeos';

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function toISODateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseISODate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateStr: string, days: number): string {
  const d = parseISODate(dateStr);
  d.setDate(d.getDate() + days);
  return toISODateString(d);
}

export function getNextRecurrenceDate(dateStr: string, recurrence: TaskRecurrence): string | null {
  if (recurrence === 'daily') return addDays(dateStr, 1);
  if (recurrence === 'weekly') return addDays(dateStr, 7);
  if (recurrence === 'monthly') {
    const d = parseISODate(dateStr);
    const targetDay = d.getDate();
    d.setMonth(d.getMonth() + 1, 1);
    const daysInNextMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(targetDay, daysInNextMonth));
    return toISODateString(d);
  }
  return null;
}

export function getWeekDates(anchorDateStr: string): string[] {
  const anchor = parseISODate(anchorDateStr);
  const day = anchor.getDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() + diffToMonday);
  const result: string[] = [];
  for (let i = 0; i < 7; i++) {
    const next = new Date(monday);
    next.setDate(monday.getDate() + i);
    result.push(toISODateString(next));
  }
  return result;
}

export function getMonthCalendarGrid(year: number, monthIndex: number): {
  dateStr: string;
  inCurrentMonth: boolean;
}[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startDay = firstOfMonth.getDay(); // 0=Sun..6=Sat
  const offsetToMonday = startDay === 0 ? -6 : 1 - startDay;
  const gridStart = new Date(year, monthIndex, 1 + offsetToMonday);

  const cells: { dateStr: string; inCurrentMonth: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(gridStart);
    cellDate.setDate(gridStart.getDate() + i);
    cells.push({
      dateStr: toISODateString(cellDate),
      inCurrentMonth: cellDate.getMonth() === monthIndex,
    });
  }
  return cells;
}

export function daysUntil(targetDateStr: string, todayStr: string): number {
  const target = parseISODate(targetDateStr);
  const today = parseISODate(todayStr);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((target.getTime() - today.getTime()) / msPerDay);
}

export function getGreeting(hour: number, displayName: string): string {
  const trimmed = displayName.trim();
  const suffix = trimmed ? `, ${trimmed}` : '';
  if (hour < 12) return `Good morning${suffix}`;
  if (hour < 17) return `Good afternoon${suffix}`;
  return `Good evening${suffix}`;
}

export function formatDurationMinutes(totalMinutes: number): string {
  if (totalMinutes <= 0) return '0m';
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function formatCurrency(amount: number, currency = 'PKR'): string {
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString(undefined, {
    minimumFractionDigits: abs % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${amount < 0 ? '-' : ''}${currency} ${formatted}`;
}

const PRIORITY_WEIGHT: Record<Priority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export function sortTasks(tasks: TaskItem[]): TaskItem[] {
  return [...tasks].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    if (PRIORITY_WEIGHT[a.priority] !== PRIORITY_WEIGHT[b.priority]) {
      return PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
    }
    const timeA = a.dueTime || '99:99';
    const timeB = b.dueTime || '99:99';
    if (timeA !== timeB) return timeA.localeCompare(timeB);
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export function getTodayTasks(tasks: TaskItem[], todayStr: string): TaskItem[] {
  return sortTasks(tasks.filter((t) => t.dueDate === todayStr));
}

export function getOverdueTasks(tasks: TaskItem[], todayStr: string): TaskItem[] {
  return sortTasks(tasks.filter((t) => !t.completed && t.dueDate < todayStr));
}

export function getDailyPriorities(tasks: TaskItem[], todayStr: string): TaskItem[] {
  return sortTasks(
    tasks.filter((t) => !t.completed && t.dueDate <= todayStr && t.priority === 'high')
  );
}

export function isHabitDueOnDate(habit: HabitItem, dateStr: string): boolean {
  if (habit.frequency === 'daily') return true;
  const day = parseISODate(dateStr).getDay();
  const targetDays =
    habit.targetDaysOfWeek && habit.targetDaysOfWeek.length > 0
      ? habit.targetDaysOfWeek
      : [1, 3, 5];
  return targetDays.includes(day);
}

export function isHabitCompletedOnDate(habit: HabitItem, dateStr: string): boolean {
  return habit.completedDates.includes(dateStr);
}

export function computeHabitOverview(habits: HabitItem[], todayStr: string) {
  const dueToday = habits.filter((h) => isHabitDueOnDate(h, todayStr));
  const completedToday = dueToday.filter((h) => isHabitCompletedOnDate(h, todayStr));
  return {
    totalHabits: habits.length,
    dueTodayCount: dueToday.length,
    completedTodayCount: completedToday.length,
  };
}

export function computeHabitDailyRates(
  habits: HabitItem[],
  endDateStr: string,
  daysCount = 14
): { date: string; due: number; completed: number; rate: number }[] {
  const result: { date: string; due: number; completed: number; rate: number }[] = [];
  for (let i = daysCount - 1; i >= 0; i--) {
    const date = addDays(endDateStr, -i);
    const dueHabits = habits.filter((h) => isHabitDueOnDate(h, date));
    const completed = dueHabits.filter((h) => isHabitCompletedOnDate(h, date)).length;
    const due = dueHabits.length;
    result.push({
      date,
      due,
      completed,
      rate: due > 0 ? Math.round((completed / due) * 100) : 0,
    });
  }
  return result;
}

export function computeHabitStreak(habit: HabitItem, todayStr: string): number {
  const completedSet = new Set(habit.completedDates);
  let streak = 0;
  let cursor = todayStr;

  if (!completedSet.has(cursor)) {
    cursor = addDays(cursor, -1);
  }

  for (let i = 0; i < 365; i++) {
    if (isHabitDueOnDate(habit, cursor)) {
      if (completedSet.has(cursor)) {
        streak++;
      } else {
        break;
      }
    }
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function computeStudyProgress(
  subjects: StudySubject[],
  topics: StudyTopic[],
  sessions: StudySession[],
  todayStr: string
) {
  const totalMinutes = sessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const todayMinutes = sessions
    .filter((s) => s.date === todayStr)
    .reduce((acc, s) => acc + s.durationMinutes, 0);
  const completedTopics = topics.filter((t) => t.completed).length;
  const pendingRevisions = topics.filter(
    (t) => t.revisionDate && !t.revisionDone && t.revisionDate <= addDays(todayStr, 7)
  ).length;

  return {
    subjectCount: subjects.length,
    totalTopics: topics.length,
    completedTopics,
    totalMinutes,
    todayMinutes,
    pendingRevisions,
  };
}

export function computeProjectProgress(project: ProjectItem): {
  totalTasks: number;
  completedTasks: number;
  percent: number | null;
} {
  const totalTasks = project.tasks.length;
  const completedTasks = project.tasks.filter((t) => t.completed).length;
  return {
    totalTasks,
    completedTasks,
    percent: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : null,
  };
}

export function computeMonthlyFinanceSummary(
  transactions: FinanceTransaction[],
  budgets: FinanceBudget[],
  monthPrefix: string // YYYY-MM
) {
  const monthTx = transactions.filter((t) => t.date.startsWith(monthPrefix));
  let totalIncome = 0;
  let totalExpense = 0;
  const expenseByCategory: Record<string, number> = {};

  for (const t of monthTx) {
    if (t.type === 'income') {
      totalIncome += t.amount;
    } else {
      totalExpense += t.amount;
      expenseByCategory[t.category] = (expenseByCategory[t.category] || 0) + t.amount;
    }
  }

  const budgetStatuses = budgets.map((b) => {
    const spent = expenseByCategory[b.category] || 0;
    const pct = b.monthlyLimit > 0 ? Math.round((spent / b.monthlyLimit) * 100) : 0;
    return {
      category: b.category,
      limit: b.monthlyLimit,
      spent,
      percent: pct,
      overBudget: b.monthlyLimit > 0 && spent > b.monthlyLimit,
    };
  });

  const categoryBreakdown = Object.entries(expenseByCategory)
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);

  return {
    monthTx,
    totalIncome,
    totalExpense,
    netBalance: totalIncome - totalExpense,
    categoryBreakdown,
    budgetStatuses,
  };
}

export interface DeadlineItem {
  id: string;
  kind: 'task' | 'exam' | 'assignment' | 'goal' | 'project' | 'event';
  title: string;
  date: string;
  daysLeft: number;
  subtitle?: string;
}

export function doesYearlyEventMatchDate(event: CalendarEvent, dateStr: string): boolean {
  if (!event.recurringYearly) return event.date === dateStr;
  return event.date.slice(5) === dateStr.slice(5) && dateStr >= event.date;
}

export function getUpcomingDeadlines(
  params: {
    tasks: TaskItem[];
    subjects: StudySubject[];
    assignments?: StudyAssignment[];
    goals: GoalItem[];
    projects: ProjectItem[];
    calendarEvents?: CalendarEvent[];
  },
  todayStr: string,
  limit = 8
): DeadlineItem[] {
  const items: DeadlineItem[] = [];

  for (const t of params.tasks) {
    if (!t.completed && t.dueDate) {
      items.push({
        id: `task-${t.id}`,
        kind: 'task',
        title: t.title,
        date: t.dueDate,
        daysLeft: daysUntil(t.dueDate, todayStr),
        subtitle: t.category,
      });
    }
  }

  for (const s of params.subjects) {
    if (s.examDate) {
      items.push({
        id: `exam-${s.id}`,
        kind: 'exam',
        title: `${s.name} Exam`,
        date: s.examDate,
        daysLeft: daysUntil(s.examDate, todayStr),
        subtitle: 'Examination',
      });
    }
  }

  for (const a of params.assignments || []) {
    if (!a.completed && a.dueDate) {
      items.push({
        id: `assignment-${a.id}`,
        kind: 'assignment',
        title: a.title,
        date: a.dueDate,
        daysLeft: daysUntil(a.dueDate, todayStr),
        subtitle: 'Assignment',
      });
    }
  }

  for (const g of params.goals) {
    if (!g.completed && g.targetDate) {
      items.push({
        id: `goal-${g.id}`,
        kind: 'goal',
        title: g.title,
        date: g.targetDate,
        daysLeft: daysUntil(g.targetDate, todayStr),
        subtitle: `${g.progress}% complete`,
      });
    }
  }

  for (const p of params.projects) {
    if (p.status !== 'completed' && p.deadline) {
      items.push({
        id: `project-${p.id}`,
        kind: 'project',
        title: p.title,
        date: p.deadline,
        daysLeft: daysUntil(p.deadline, todayStr),
        subtitle: 'Project deadline',
      });
    }
  }

  for (const ev of params.calendarEvents || []) {
    const d = daysUntil(ev.date, todayStr);
    if (d >= 0 && d <= 30) {
      items.push({
        id: `event-${ev.id}`,
        kind: 'event',
        title: ev.title,
        date: ev.date,
        daysLeft: d,
        subtitle: ev.kind.charAt(0).toUpperCase() + ev.kind.slice(1),
      });
    }
  }

  return items
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, limit);
}

export function validateBackupPayload(raw: unknown): {
  valid: boolean;
  error?: string;
  backup?: LifeOSBackupFile;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'Backup file must be a JSON object.' };
  }
  const obj = raw as Record<string, unknown>;
  if (
    obj.app !== 'LifeOS' ||
    (obj.version !== 1 && obj.version !== 2) ||
    !obj.data ||
    typeof obj.data !== 'object'
  ) {
    return { valid: false, error: 'Unrecognized LifeOS backup format or unsupported version.' };
  }
  const data = obj.data as Record<string, unknown>;
  const requiredArrays = [
    'tasks',
    'subjects',
    'topics',
    'studySessions',
    'goals',
    'habits',
    'notes',
    'projects',
  ];
  for (const key of requiredArrays) {
    if (!Array.isArray(data[key])) {
      return { valid: false, error: `Missing or invalid "${key}" collection in backup.` };
    }
  }
  if (!data.preferences || typeof data.preferences !== 'object') {
    return { valid: false, error: 'Missing preferences in backup.' };
  }
  return { valid: true, backup: raw as LifeOSBackupFile };
}
