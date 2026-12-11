import React, { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CalendarEvent,
  CalendarEventKind,
  GoalItem,
  ProjectItem,
  StudyAssignment,
  StudySubject,
  TaskItem,
} from '../types/lifeos';
import {
  doesYearlyEventMatchDate,
  getMonthCalendarGrid,
  parseISODate,
  toISODateString,
} from '../utils/lifeosLogic';

interface CalendarViewProps {
  events: CalendarEvent[];
  tasks: TaskItem[];
  subjects: StudySubject[];
  assignments: StudyAssignment[];
  goals: GoalItem[];
  projects: ProjectItem[];
  onSaveEvent: (input: Omit<CalendarEvent, 'id' | 'createdAt'> & { id?: string }) => Promise<void>;
  onDeleteEvent: (id: string) => Promise<void>;
}

interface AgendaEntry {
  id: string;
  source: 'event' | 'task' | 'exam' | 'assignment' | 'goal' | 'project';
  title: string;
  label: string;
  time?: string;
  notes?: string;
  deletableEventId?: string;
}

const WEEKDAY_HEADERS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  events,
  tasks,
  subjects,
  assignments,
  goals,
  projects,
  onSaveEvent,
  onDeleteEvent,
}) => {
  const now = new Date();
  const todayStr = toISODateString(now);

  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [filterKind, setFilterKind] = useState<'all' | 'events' | 'tasks' | 'study'>('all');

  // Event form
  const [formOpen, setFormOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayStr);
  const [time, setTime] = useState('');
  const [kind, setKind] = useState<CalendarEventKind>('event');
  const [recurringYearly, setRecurringYearly] = useState(false);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const gridCells = useMemo(
    () => getMonthCalendarGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const getEntriesForDate = (dateStr: string): AgendaEntry[] => {
    const list: AgendaEntry[] = [];

    if (filterKind === 'all' || filterKind === 'events') {
      for (const ev of events) {
        if (doesYearlyEventMatchDate(ev, dateStr)) {
          list.push({
            id: `ev-${ev.id}-${dateStr}`,
            source: 'event',
            title: ev.title,
            label: ev.kind.charAt(0).toUpperCase() + ev.kind.slice(1),
            time: ev.time,
            notes: ev.notes,
            deletableEventId: ev.id,
          });
        }
      }
      for (const g of goals) {
        if (g.targetDate === dateStr) {
          list.push({
            id: `goal-${g.id}`,
            source: 'goal',
            title: g.title,
            label: 'Goal target',
          });
        }
      }
      for (const p of projects) {
        if (p.deadline === dateStr) {
          list.push({
            id: `proj-${p.id}`,
            source: 'project',
            title: p.title,
            label: 'Project deadline',
          });
        }
      }
    }

    if (filterKind === 'all' || filterKind === 'tasks') {
      for (const t of tasks) {
        if (t.dueDate === dateStr) {
          list.push({
            id: `task-${t.id}`,
            source: 'task',
            title: t.title,
            label: t.completed ? 'Task (done)' : 'Task',
            time: t.dueTime,
          });
        }
      }
    }

    if (filterKind === 'all' || filterKind === 'study') {
      for (const s of subjects) {
        if (s.examDate === dateStr) {
          list.push({
            id: `exam-${s.id}`,
            source: 'exam',
            title: `${s.name} Exam`,
            label: 'Examination',
          });
        }
      }
      for (const a of assignments) {
        if (a.dueDate === dateStr) {
          const subj = subjects.find((s) => s.id === a.subjectId);
          list.push({
            id: `assign-${a.id}`,
            source: 'assignment',
            title: a.title,
            label: subj ? `Assignment · ${subj.name}` : 'Assignment',
          });
        }
      }
    }

    return list;
  };

  const selectedEntries = useMemo(
    () => getEntriesForDate(selectedDate),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedDate, events, tasks, subjects, assignments, goals, projects, filterKind]
  );

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const openAddForDate = (targetDate: string) => {
    setTitle('');
    setDate(targetDate);
    setTime('');
    setKind('event');
    setRecurringYearly(false);
    setNotes('');
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter a title.');
      return;
    }
    if (!date) {
      setFormError('Please select a date.');
      return;
    }
    await onSaveEvent({
      title: title.trim(),
      date,
      time: time || undefined,
      kind,
      recurringYearly: kind === 'birthday' ? true : recurringYearly,
      notes: notes.trim() || undefined,
    });
    setSelectedDate(date);
    setFormOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Calendar & Reminders
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Monthly overview uniting events, birthdays, exams, assignments, deadlines, and reminders.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openAddForDate(selectedDate)}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Add Event or Reminder</span>
        </button>
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <h2 className="min-w-[160px] text-center font-display text-base font-semibold text-slate-900 dark:text-slate-50">
            {monthLabel}
          </h2>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setViewYear(now.getFullYear());
              setViewMonth(now.getMonth());
              setSelectedDate(todayStr);
            }}
            className="ml-1 rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Today
          </button>
        </div>

        <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'events', label: 'Events' },
              { id: 'tasks', label: 'Tasks' },
              { id: 'study', label: 'Exams & Study' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterKind(f.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                filterKind === f.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Add Event Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              New Calendar Entry
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              aria-label="Close event form"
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="cal-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Title
              </label>
              <input
                id="cal-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Sister's birthday, Passport renewal, Doctor visit"
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="cal-kind" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Entry Type
              </label>
              <select
                id="cal-kind"
                value={kind}
                onChange={(e) => {
                  const k = e.target.value as CalendarEventKind;
                  setKind(k);
                  if (k === 'birthday') setRecurringYearly(true);
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="event">Event</option>
                <option value="birthday">Birthday</option>
                <option value="important">Important Date</option>
                <option value="reminder">Custom Reminder</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="cal-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Date
                </label>
                <input
                  id="cal-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="cal-time" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Time (optional)
                </label>
                <input
                  id="cal-time"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="sm:col-span-2 flex items-center gap-2">
              <input
                id="cal-yearly"
                type="checkbox"
                checked={recurringYearly}
                onChange={(e) => setRecurringYearly(e.target.checked)}
                className="h-4 w-4 accent-blue-600"
              />
              <label htmlFor="cal-yearly" className="text-sm text-slate-700 dark:text-slate-300">
                Repeat every year (useful for birthdays & anniversaries)
              </label>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="cal-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Notes (optional)
              </label>
              <input
                id="cal-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3">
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
              Save Entry
            </button>
          </div>
        </form>
      )}

      {/* Calendar Grid + Daily Agenda Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
            {WEEKDAY_HEADERS.map((day) => (
              <div
                key={day}
                className="py-2.5 text-center text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
            {gridCells.map((cell) => {
              const entries = getEntriesForDate(cell.dateStr);
              const isSelected = cell.dateStr === selectedDate;
              const isToday = cell.dateStr === todayStr;
              const dayNum = Number(cell.dateStr.slice(-2));

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateStr)}
                  className={`min-h-[76px] sm:min-h-[90px] p-2 text-left flex flex-col justify-between transition-colors ${
                    isSelected
                      ? 'bg-blue-50/80 dark:bg-blue-950/40 ring-2 ring-inset ring-blue-600'
                      : cell.inCurrentMonth
                        ? 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        : 'bg-slate-50/50 dark:bg-slate-950/40 text-slate-400 dark:text-slate-600'
                  }`}
                >
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-md font-mono text-xs font-medium ${
                      isToday
                        ? 'bg-blue-600 text-white'
                        : cell.inCurrentMonth
                          ? 'text-slate-800 dark:text-slate-200'
                          : 'text-slate-400 dark:text-slate-600'
                    }`}
                  >
                    {dayNum}
                  </span>

                  {entries.length > 0 && (
                    <div className="mt-1 space-y-0.5 w-full overflow-hidden">
                      {entries.slice(0, 2).map((en) => (
                        <p
                          key={en.id}
                          className="truncate text-[10px] font-medium text-slate-700 dark:text-slate-300"
                        >
                          {en.title}
                        </p>
                      ))}
                      {entries.length > 2 && (
                        <p className="font-mono text-[10px] text-blue-600 dark:text-blue-400">
                          +{entries.length - 2} more
                        </p>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Daily Agenda Panel */}
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
          <div className="border-b border-slate-200 dark:border-slate-800 px-5 py-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                Daily Agenda
              </p>
              <h3 className="mt-0.5 text-base font-semibold text-slate-900 dark:text-slate-50">
                {parseISODate(selectedDate).toLocaleDateString(undefined, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                })}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => openAddForDate(selectedDate)}
              aria-label={`Add event on ${selectedDate}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          {selectedEntries.length === 0 ? (
            <div className="flex-1 px-5 py-10 text-center">
              <CalendarIcon className="mx-auto h-7 w-7 text-slate-300 dark:text-slate-600" />
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Nothing scheduled for {selectedDate}.
              </p>
              <button
                type="button"
                onClick={() => openAddForDate(selectedDate)}
                className="mt-3 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Add Reminder or Event
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {selectedEntries.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {item.label}
                      {item.time ? ` · ${item.time}` : ''}
                    </p>
                    {item.notes && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {item.notes}
                      </p>
                    )}
                  </div>
                  {item.deletableEventId && (
                    <button
                      type="button"
                      onClick={() => void onDeleteEvent(item.deletableEventId!)}
                      aria-label={`Delete "${item.title}"`}
                      className="p-1.5 text-slate-400 hover:text-red-600 shrink-0"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
};
