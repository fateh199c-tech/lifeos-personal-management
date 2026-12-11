import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type {
  CalendarEvent,
  CalendarEventKind,
  FinanceTransaction,
  NoteItem,
  NoteKind,
  Priority,
  StudySession,
  StudySubject,
  TaskItem,
  TaskRecurrence,
  TransactionType,
} from '../types/lifeos';
import { toISODateString } from '../utils/lifeosLogic';

export type QuickAddTab = 'task' | 'finance' | 'note' | 'event' | 'study';

interface QuickAddModalProps {
  open: boolean;
  initialTab?: QuickAddTab;
  currency: string;
  subjects: StudySubject[];
  onClose: () => void;
  onSaveTask: (input: Omit<TaskItem, 'id' | 'createdAt'>) => Promise<void>;
  onSaveTransaction: (input: Omit<FinanceTransaction, 'id' | 'createdAt'>) => Promise<void>;
  onSaveNote: (input: Omit<NoteItem, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onSaveCalendarEvent: (input: Omit<CalendarEvent, 'id' | 'createdAt'>) => Promise<void>;
  onAddStudySession: (input: Omit<StudySession, 'id' | 'createdAt'>) => Promise<void>;
  onNavigateToStudy: () => void;
}

const TAB_LABELS: { id: QuickAddTab; label: string }[] = [
  { id: 'task', label: 'Task' },
  { id: 'finance', label: 'Expense / Income' },
  { id: 'note', label: 'Note / Idea' },
  { id: 'event', label: 'Event / Reminder' },
  { id: 'study', label: 'Study Session' },
];

export const QuickAddModal: React.FC<QuickAddModalProps> = ({
  open,
  initialTab = 'task',
  currency,
  subjects,
  onClose,
  onSaveTask,
  onSaveTransaction,
  onSaveNote,
  onSaveCalendarEvent,
  onAddStudySession,
  onNavigateToStudy,
}) => {
  const todayStr = toISODateString(new Date());
  const [tab, setTab] = useState<QuickAddTab>(initialTab);
  const [error, setError] = useState<string | null>(null);

  // Task state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDate, setTaskDate] = useState(todayStr);
  const [taskTime, setTaskTime] = useState('');
  const [taskPriority, setTaskPriority] = useState<Priority>('medium');
  const [taskCategory, setTaskCategory] = useState('Personal');
  const [taskRecurrence, setTaskRecurrence] = useState<TaskRecurrence>('none');

  // Finance state
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('Groceries');
  const [txDate, setTxDate] = useState(todayStr);
  const [txDesc, setTxDesc] = useState('');

  // Note state
  const [noteKind, setNoteKind] = useState<NoteKind>('note');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteCategory, setNoteCategory] = useState('General');
  const [noteContent, setNoteContent] = useState('');
  const [notePinned, setNotePinned] = useState(false);

  // Event state
  const [evKind, setEvKind] = useState<CalendarEventKind>('event');
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState(todayStr);
  const [evTime, setEvTime] = useState('');
  const [evYearly, setEvYearly] = useState(false);

  // Study session state
  const [studySubjectId, setStudySubjectId] = useState('');
  const [studyMinutes, setStudyMinutes] = useState('45');
  const [studyDate, setStudyDate] = useState(todayStr);
  const [studyNotes, setStudyNotes] = useState('');

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setError(null);
    setTaskDate(todayStr);
    setTxDate(todayStr);
    setEvDate(todayStr);
    setStudyDate(todayStr);
    if (subjects.length > 0 && !studySubjectId) {
      setStudySubjectId(subjects[0].id);
    }
  }, [open, initialTab, todayStr, subjects, studySubjectId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleTabChange = (next: QuickAddTab) => {
    setTab(next);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (tab === 'task') {
      if (!taskTitle.trim()) {
        setError('Please enter a task title.');
        return;
      }
      await onSaveTask({
        title: taskTitle.trim(),
        dueDate: taskDate || todayStr,
        dueTime: taskTime || undefined,
        priority: taskPriority,
        category: taskCategory.trim() || 'Personal',
        recurrence: taskRecurrence,
        completed: false,
      });
      setTaskTitle('');
      setTaskTime('');
      onClose();
      return;
    }

    if (tab === 'finance') {
      const parsed = Number(txAmount);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        setError('Please enter a valid positive amount.');
        return;
      }
      await onSaveTransaction({
        type: txType,
        amount: parsed,
        category: txCategory,
        date: txDate || todayStr,
        description: txDesc.trim() || txCategory,
      });
      setTxAmount('');
      setTxDesc('');
      onClose();
      return;
    }

    if (tab === 'note') {
      if (!noteTitle.trim() && !noteContent.trim()) {
        setError('Please enter a title or note content.');
        return;
      }
      await onSaveNote({
        title: noteTitle.trim() || 'Quick Capture',
        content: noteContent.trim(),
        category: noteCategory.trim() || 'General',
        kind: noteKind === 'idea' ? 'idea' : 'note',
        pinned: notePinned,
      });
      setNoteTitle('');
      setNoteContent('');
      setNotePinned(false);
      onClose();
      return;
    }

    if (tab === 'event') {
      if (!evTitle.trim()) {
        setError('Please enter an event or reminder title.');
        return;
      }
      await onSaveCalendarEvent({
        title: evTitle.trim(),
        date: evDate || todayStr,
        time: evTime || undefined,
        kind: evKind,
        recurringYearly: evKind === 'birthday' ? true : evYearly,
      });
      setEvTitle('');
      setEvTime('');
      setEvYearly(false);
      onClose();
      return;
    }

    if (tab === 'study') {
      if (!studySubjectId) {
        setError('Select a subject first.');
        return;
      }
      const mins = Number(studyMinutes);
      if (!Number.isFinite(mins) || mins <= 0) {
        setError('Enter a valid duration in minutes.');
        return;
      }
      await onAddStudySession({
        subjectId: studySubjectId,
        date: studyDate || todayStr,
        durationMinutes: Math.round(mins),
        notes: studyNotes.trim() || undefined,
      });
      setStudyNotes('');
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div>
            <h2
              id="quick-add-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-50"
            >
              Quick Add
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Capture a task, transaction, note, event, or study log immediately.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Quick Add"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Type Tabs */}
        <div className="flex overflow-x-auto border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3 py-2 gap-1">
          {TAB_LABELS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleTabChange(item.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Form Body */}
        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300"
            >
              {error}
            </p>
          )}

          {tab === 'task' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Task Title
                </label>
                <input
                  type="text"
                  autoFocus
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="What needs to be done?"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={taskDate}
                    onChange={(e) => setTaskDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Time (optional)
                  </label>
                  <input
                    type="time"
                    value={taskTime}
                    onChange={(e) => setTaskTime(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Priority
                  </label>
                  <select
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as Priority)}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Category
                  </label>
                  <input
                    type="text"
                    value={taskCategory}
                    onChange={(e) => setTaskCategory(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Repeat
                  </label>
                  <select
                    value={taskRecurrence}
                    onChange={(e) => setTaskRecurrence(e.target.value as TaskRecurrence)}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="none">No repeat</option>
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                    <option value="monthly">Monthly</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {tab === 'finance' && (
            <div className="space-y-3">
              <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setTxType('expense');
                    setTxCategory('Groceries');
                  }}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-medium ${
                    txType === 'expense'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Expense
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTxType('income');
                    setTxCategory('Salary');
                  }}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-medium ${
                    txType === 'income'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Income
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Amount ({currency})
                  </label>
                  <input
                    type="number"
                    autoFocus
                    min="0"
                    step="any"
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    placeholder="0"
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Date
                  </label>
                  <input
                    type="date"
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Category
                  </label>
                  <select
                    value={txCategory}
                    onChange={(e) => setTxCategory(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {(txType === 'expense'
                      ? [
                          'Groceries',
                          'Food & Dining',
                          'Transport',
                          'Bills & Utilities',
                          'Education',
                          'Health',
                          'Shopping',
                          'Charity / Sadaqah',
                          'Housing',
                          'Other',
                        ]
                      : ['Salary', 'Freelance', 'Business', 'Allowance', 'Gift', 'Other']
                    ).map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Description
                  </label>
                  <input
                    type="text"
                    value={txDesc}
                    onChange={(e) => setTxDesc(e.target.value)}
                    placeholder="Optional details"
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'note' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                  <button
                    type="button"
                    onClick={() => setNoteKind('note')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                      noteKind === 'note'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Note
                  </button>
                  <button
                    type="button"
                    onClick={() => setNoteKind('idea')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                      noteKind === 'idea'
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Idea
                  </button>
                </div>
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={notePinned}
                    onChange={(e) => setNotePinned(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  <span>Pin note</span>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Title
                  </label>
                  <input
                    type="text"
                    autoFocus
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder="Note or idea title"
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Category
                  </label>
                  <input
                    type="text"
                    value={noteCategory}
                    onChange={(e) => setNoteCategory(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Content
                </label>
                <textarea
                  rows={3}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Write your thoughts..."
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          {tab === 'event' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Title
                </label>
                <input
                  type="text"
                  autoFocus
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="Event, birthday, or reminder"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Type
                  </label>
                  <select
                    value={evKind}
                    onChange={(e) => setEvKind(e.target.value as CalendarEventKind)}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100"
                  >
                    <option value="event">Event</option>
                    <option value="birthday">Birthday</option>
                    <option value="important">Important Date</option>
                    <option value="reminder">Reminder</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Date
                  </label>
                  <input
                    type="date"
                    value={evDate}
                    onChange={(e) => setEvDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Time
                  </label>
                  <input
                    type="time"
                    value={evTime}
                    onChange={(e) => setEvTime(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={evKind === 'birthday' ? true : evYearly}
                  disabled={evKind === 'birthday'}
                  onChange={(e) => setEvYearly(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                <span>Repeat every year</span>
              </label>
            </div>
          )}

          {tab === 'study' && (
            <div className="space-y-3">
              {subjects.length === 0 ? (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-center space-y-2">
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Create a subject first before logging a study session.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigateToStudy();
                    }}
                    className="inline-flex min-h-[36px] items-center rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    Open Study Centre
                  </button>
                </div>
              ) : (
                <>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Subject
                    </label>
                    <select
                      value={studySubjectId}
                      onChange={(e) => setStudySubjectId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                    >
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Duration (minutes)
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={studyMinutes}
                        onChange={(e) => setStudyMinutes(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Date
                      </label>
                      <input
                        type="date"
                        value={studyDate}
                        onChange={(e) => setStudyDate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Session Notes (optional)
                    </label>
                    <input
                      type="text"
                      value={studyNotes}
                      onChange={(e) => setStudyNotes(e.target.value)}
                      placeholder="Chapters or problems covered"
                      className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </>
              )}
            </div>
          )}

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-1.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            {(tab !== 'study' || subjects.length > 0) && (
              <button
                type="submit"
                className="min-h-[38px] rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
              >
                Save Entry
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
