import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Pencil,
  Plus,
  Repeat,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { Priority, TaskItem, TaskRecurrence } from '../types/lifeos';
import {
  addDays,
  getMonthCalendarGrid,
  getOverdueTasks,
  getWeekDates,
  parseISODate,
  sortTasks,
  toISODateString,
} from '../utils/lifeosLogic';

interface DailyPlannerViewProps {
  tasks: TaskItem[];
  onSaveTask: (input: Omit<TaskItem, 'id' | 'createdAt'> & { id?: string }) => Promise<void>;
  onToggleTask: (id: string) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
}

const DEFAULT_CATEGORIES = ['Personal', 'Work', 'Education', 'Health', 'Finance', 'Errands'];

export const DailyPlannerView: React.FC<DailyPlannerViewProps> = ({
  tasks,
  onSaveTask,
  onToggleTask,
  onDeleteTask,
}) => {
  const todayStr = toISODateString(new Date());
  const [viewMode, setViewMode] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick task inline input
  const [quickTitle, setQuickTitle] = useState('');

  // Detailed form
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [dueDate, setDueDate] = useState(todayStr);
  const [dueTime, setDueTime] = useState('');
  const [category, setCategory] = useState('Personal');
  const [customCategory, setCustomCategory] = useState('');
  const [recurrence, setRecurrence] = useState<TaskRecurrence>('none');
  const [formError, setFormError] = useState<string | null>(null);

  const availableCategories = useMemo(() => {
    const set = new Set<string>(DEFAULT_CATEGORIES);
    for (const t of tasks) {
      if (t.category) set.add(t.category);
    }
    return Array.from(set);
  }, [tasks]);

  const overdueTasks = useMemo(() => getOverdueTasks(tasks, todayStr), [tasks, todayStr]);
  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const anchorObj = useMemo(() => parseISODate(selectedDate), [selectedDate]);
  const monthCells = useMemo(
    () => getMonthCalendarGrid(anchorObj.getFullYear(), anchorObj.getMonth()),
    [anchorObj]
  );

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortTasks(tasks).filter((task) => {
      if (viewMode === 'daily') {
        if (task.dueDate !== selectedDate) return false;
      } else if (viewMode === 'weekly') {
        if (!weekDates.includes(task.dueDate)) return false;
      } else {
        const monthPrefix = selectedDate.slice(0, 7);
        if (!task.dueDate.startsWith(monthPrefix)) return false;
      }
      if (statusFilter === 'pending' && task.completed) return false;
      if (statusFilter === 'completed' && !task.completed) return false;
      if (categoryFilter !== 'all' && task.category !== categoryFilter) return false;
      if (q) {
        const hay = `${task.title} ${task.notes || ''} ${task.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, viewMode, selectedDate, weekDates, statusFilter, categoryFilter, searchQuery]);

  const pendingCount = filteredTasks.filter((t) => !t.completed).length;
  const completedCount = filteredTasks.filter((t) => t.completed).length;

  const openCreateForm = (prefillDate?: string) => {
    setEditingId(undefined);
    setTitle('');
    setNotes('');
    setPriority('medium');
    setDueDate(prefillDate || selectedDate);
    setDueTime('');
    setCategory('Personal');
    setCustomCategory('');
    setRecurrence('none');
    setFormError(null);
    setFormOpen(true);
  };

  const openEditForm = (task: TaskItem) => {
    setEditingId(task.id);
    setTitle(task.title);
    setNotes(task.notes || '');
    setPriority(task.priority);
    setDueDate(task.dueDate);
    setDueTime(task.dueTime || '');
    setRecurrence(task.recurrence || 'none');
    if (DEFAULT_CATEGORIES.includes(task.category)) {
      setCategory(task.category);
      setCustomCategory('');
    } else {
      setCategory('__custom__');
      setCustomCategory(task.category);
    }
    setFormError(null);
    setFormOpen(true);
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    await onSaveTask({
      title: quickTitle.trim(),
      priority: 'medium',
      dueDate: selectedDate,
      category: 'Personal',
      recurrence: 'none',
      completed: false,
    });
    setQuickTitle('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setFormError('Please enter a task title.');
      return;
    }
    if (!dueDate) {
      setFormError('Please choose a due date.');
      return;
    }
    const finalCategory =
      category === '__custom__' ? customCategory.trim() || 'Personal' : category;

    const existing = editingId ? tasks.find((t) => t.id === editingId) : undefined;
    await onSaveTask({
      id: editingId,
      title: trimmedTitle,
      notes: notes.trim() || undefined,
      priority,
      dueDate,
      dueTime: dueTime || undefined,
      category: finalCategory,
      recurrence,
      completed: existing ? existing.completed : false,
      completedAt: existing?.completedAt,
    });
    setFormOpen(false);
  };

  const shiftRange = (direction: -1 | 1) => {
    if (viewMode === 'daily') {
      setSelectedDate((prev) => addDays(prev, direction));
    } else if (viewMode === 'weekly') {
      setSelectedDate((prev) => addDays(prev, direction * 7));
    } else {
      const d = parseISODate(selectedDate);
      d.setMonth(d.getMonth() + direction, 1);
      setSelectedDate(toISODateString(d));
    }
  };

  const selectedDateFormatted = parseISODate(selectedDate).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const renderTaskRow = (task: TaskItem) => (
    <li
      key={task.id}
      className="flex items-start justify-between gap-3 px-4 sm:px-5 py-3.5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
    >
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <button
          type="button"
          onClick={() => void onToggleTask(task.id)}
          aria-label={
            task.completed
              ? `Mark "${task.title}" as pending`
              : `Mark "${task.title}" as completed`
          }
          className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center text-slate-400 hover:text-blue-600 dark:hover:text-blue-400"
        >
          {task.completed ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
          ) : (
            <Circle className="h-5 w-5" />
          )}
        </button>
        <div className="min-w-0 flex-1">
          <p
            className={`text-sm font-medium ${
              task.completed
                ? 'line-through text-slate-400 dark:text-slate-500'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {task.title}
          </p>
          {task.notes && (
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
              {task.notes}
            </p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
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
            <span aria-hidden="true">·</span>
            <span className="font-mono">{task.dueDate}</span>
            {task.dueTime && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{task.dueTime}</span>
              </>
            )}
            {task.recurrence && task.recurrence !== 'none' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 capitalize text-blue-600 dark:text-blue-400">
                  <Repeat className="h-3 w-3" />
                  {task.recurrence}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => openEditForm(task)}
          aria-label={`Edit "${task.title}"`}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
        >
          <Pencil className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => void onDeleteTask(task.id)}
          aria-label={`Delete "${task.title}"`}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-600 dark:hover:text-red-400 transition-colors"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </li>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Daily Planner
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Organise tasks, recurring routines, and overdue reminders across daily, weekly, and monthly views.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateForm()}
          className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>New Task</span>
        </button>
      </div>

      {/* Overdue Tasks Alert Banner */}
      {overdueTasks.length > 0 && (
        <section
          aria-label="Overdue tasks"
          className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/25 p-4 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Overdue Tasks ({overdueTasks.length})</span>
            </div>
          </div>
          <ul className="divide-y divide-amber-200/60 dark:divide-amber-900/40">
            {overdueTasks.slice(0, 5).map((task) => (
              <li key={task.id} className="flex items-center justify-between gap-3 py-2">
                <button
                  type="button"
                  onClick={() => void onToggleTask(task.id)}
                  className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                >
                  <Circle className="h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
                  <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {task.title}
                  </span>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-xs text-amber-800 dark:text-amber-300">
                    {task.dueDate}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditForm(task)}
                    className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    Reschedule
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Quick Task Bar */}
      <form
        onSubmit={handleQuickAdd}
        className="flex flex-col sm:flex-row gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3"
      >
        <input
          type="text"
          value={quickTitle}
          onChange={(e) => setQuickTitle(e.target.value)}
          placeholder={`Quick-add a task for ${selectedDate}...`}
          aria-label="Quick task title"
          className="flex-1 bg-transparent px-2 py-1.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none"
        />
        <button
          type="submit"
          className="rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-medium text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-slate-200 whitespace-nowrap"
        >
          Quick Add
        </button>
      </form>

      {/* Toolbar: View mode, Date Navigation, Search & Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1" role="group" aria-label="Planner view mode">
            {(['daily', 'weekly', 'monthly'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                  viewMode === mode
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-1.5 py-1">
            <button
              type="button"
              onClick={() => shiftRange(-1)}
              aria-label="Previous range"
              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              aria-label="Select planner date"
              className="bg-transparent px-2 text-xs font-mono font-medium text-slate-800 dark:text-slate-200 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => shiftRange(1)}
              aria-label="Next range"
              className="flex h-8 w-8 items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            {selectedDate !== todayStr && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayStr)}
                className="ml-1 rounded-md px-2 py-1 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
              >
                Today
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              aria-label="Search tasks"
              className="h-9 w-40 sm:w-48 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-8 pr-2.5 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1" role="group" aria-label="Task status filter">
            {(['all', 'pending', 'completed'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                  statusFilter === status
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter by category"
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <option value="all">All categories</option>
            {availableCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Add / Edit Task Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              {editingId ? 'Edit Task' : 'Create New Task'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close task form"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError && (
            <p className="rounded-lg bg-red-50 dark:bg-red-950/50 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="sm:col-span-2 lg:col-span-3">
              <label htmlFor="task-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Task title
              </label>
              <input
                id="task-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Submit physics lab report"
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="task-priority" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Priority
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>

            <div>
              <label htmlFor="task-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Category
              </label>
              <select
                id="task-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                {availableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="__custom__">Custom category...</option>
              </select>
            </div>

            <div>
              <label htmlFor="task-recurrence" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Repeat
              </label>
              <select
                id="task-recurrence"
                value={recurrence}
                onChange={(e) => setRecurrence(e.target.value as TaskRecurrence)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="none">One-time</option>
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>

            {category === '__custom__' && (
              <div className="sm:col-span-2 lg:col-span-3">
                <label htmlFor="task-custom-category" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Custom category name
                </label>
                <input
                  id="task-custom-category"
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="Enter category name"
                  className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            )}

            <div>
              <label htmlFor="task-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Due date
              </label>
              <input
                id="task-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="task-time" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Due time (optional)
              </label>
              <input
                id="task-time"
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label htmlFor="task-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Notes (optional)
              </label>
              <textarea
                id="task-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Additional context or checklist details..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              {editingId ? 'Save Changes' : 'Add Task'}
            </button>
          </div>
        </form>
      )}

      {/* Daily View */}
      {viewMode === 'daily' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 px-5 py-4">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-500 dark:text-slate-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                {selectedDateFormatted}
              </h2>
            </div>
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {pendingCount} pending · {completedCount} completed
            </p>
          </div>

          {filteredTasks.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No tasks match this day and filter.
              </p>
              <button
                type="button"
                onClick={() => openCreateForm(selectedDate)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add task for {selectedDate}</span>
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredTasks.map(renderTaskRow)}
            </ul>
          )}
        </section>
      )}

      {/* Weekly View */}
      {viewMode === 'weekly' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-4">
          {weekDates.map((dateStr) => {
            const dayTasks = filteredTasks.filter((t) => t.dueDate === dateStr);
            const dateObj = parseISODate(dateStr);
            const dayLabel = dateObj.toLocaleDateString(undefined, { weekday: 'short' });
            const dayNum = dateObj.getDate();
            const isCurrentDay = dateStr === todayStr;

            return (
              <section
                key={dateStr}
                className={`flex flex-col rounded-xl border bg-white dark:bg-slate-900 ${
                  isCurrentDay
                    ? 'border-blue-500 dark:border-blue-500'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-3.5 py-3">
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      {dayLabel}
                    </p>
                    <p className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-50">
                      {dayNum}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openCreateForm(dateStr)}
                    aria-label={`Add task for ${dateStr}`}
                    className="flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex-1 p-2.5 space-y-2">
                  {dayTasks.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400 dark:text-slate-600">
                      No tasks
                    </p>
                  ) : (
                    dayTasks.map((task) => (
                      <div
                        key={task.id}
                        className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-2.5 space-y-1.5"
                      >
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            onClick={() => void onToggleTask(task.id)}
                            aria-label={`Toggle "${task.title}"`}
                            className="mt-0.5 shrink-0 text-slate-400 hover:text-blue-600"
                          >
                            {task.completed ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Circle className="h-4 w-4" />
                            )}
                          </button>
                          <span
                            className={`text-xs font-medium leading-snug break-words ${
                              task.completed
                                ? 'line-through text-slate-400'
                                : 'text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {task.title}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="truncate">{task.category}</span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditForm(task)}
                              aria-label={`Edit "${task.title}"`}
                              className="p-0.5 hover:text-slate-800 dark:hover:text-slate-200"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeleteTask(task.id)}
                              aria-label={`Delete "${task.title}"`}
                              className="p-0.5 hover:text-red-600"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Monthly View */}
      {viewMode === 'monthly' && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              {anchorObj.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Click any date to inspect or add tasks
            </span>
          </div>
          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div key={d} className="py-2 text-center text-xs font-medium text-slate-500">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
            {monthCells.map((cell) => {
              const dayTasks = filteredTasks.filter((t) => t.dueDate === cell.dateStr);
              const isToday = cell.dateStr === todayStr;
              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => {
                    setSelectedDate(cell.dateStr);
                    setViewMode('daily');
                  }}
                  className={`min-h-[76px] p-2 text-left flex flex-col justify-between transition-colors ${
                    cell.inCurrentMonth
                      ? 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      : 'bg-slate-50/50 dark:bg-slate-950/40 text-slate-400 dark:text-slate-600'
                  }`}
                >
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-md font-mono text-xs font-medium ${
                      isToday ? 'bg-blue-600 text-white' : ''
                    }`}
                  >
                    {Number(cell.dateStr.slice(-2))}
                  </span>
                  {dayTasks.length > 0 && (
                    <div className="mt-1 space-y-0.5 w-full overflow-hidden">
                      {dayTasks.slice(0, 2).map((t) => (
                        <p
                          key={t.id}
                          className={`truncate text-[10px] ${
                            t.completed
                              ? 'line-through text-slate-400'
                              : 'font-medium text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          {t.title}
                        </p>
                      ))}
                      {dayTasks.length > 2 && (
                        <p className="font-mono text-[10px] text-blue-600 dark:text-blue-400">
                          +{dayTasks.length - 2} more
                        </p>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
