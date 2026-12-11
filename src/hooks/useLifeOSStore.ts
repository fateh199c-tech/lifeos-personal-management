import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clearAllStores,
  createBackupFile,
  DEFAULT_PREFERENCES,
  deleteFromStore,
  loadFullSnapshot,
  putInStore,
  replaceFullSnapshot,
  type StoreName,
} from '../db/indexedDb';
import type {
  AdhkarDayLog,
  CalendarEvent,
  FastingLog,
  FinanceBudget,
  FinanceTransaction,
  GoalItem,
  HabitItem,
  IslamicGoal,
  LifeOSDataSnapshot,
  NoteItem,
  PrayerDayLog,
  PrayerName,
  ProjectItem,
  QuranReadingLog,
  SavingsGoal,
  StudyAssignment,
  StudyGoal,
  StudySession,
  StudySubject,
  StudyTopic,
  TaskItem,
  ThemeMode,
  UserPreferences,
} from '../types/lifeos';
import { generateId, getNextRecurrenceDate, validateBackupPayload } from '../utils/lifeosLogic';

const EMPTY_SNAPSHOT: LifeOSDataSnapshot = {
  tasks: [],
  subjects: [],
  topics: [],
  studySessions: [],
  assignments: [],
  studyGoals: [],
  goals: [],
  habits: [],
  notes: [],
  projects: [],
  prayerLogs: [],
  quranLogs: [],
  adhkarLogs: [],
  islamicGoals: [],
  fastingLogs: [],
  calendarEvents: [],
  transactions: [],
  budgets: [],
  savingsGoals: [],
  preferences: DEFAULT_PREFERENCES,
};

export interface UndoRecord {
  label: string;
  restore: () => Promise<void>;
}

function applyThemeToDOM(theme: ThemeMode) {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  try {
    localStorage.setItem('lifeos-theme', theme);
  } catch {
    // Ignore storage quota errors
  }
}

export function useLifeOSStore() {
  const [data, setData] = useState<LifeOSDataSnapshot>(EMPTY_SNAPSHOT);
  const dataRef = useRef<LifeOSDataSnapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [undoItem, setUndoItem] = useState<UndoRecord | null>(null);

  const commitState = useCallback(
    (updater: (prev: LifeOSDataSnapshot) => LifeOSDataSnapshot): LifeOSDataSnapshot => {
      const next = updater(dataRef.current);
      dataRef.current = next;
      setData(next);
      return next;
    },
    []
  );

  useEffect(() => {
    let active = true;
    loadFullSnapshot()
      .then((snapshot) => {
        if (!active) return;
        let initialTheme = snapshot.preferences.theme;
        try {
          const savedLocal = localStorage.getItem('lifeos-theme');
          if (savedLocal === 'dark' || savedLocal === 'light') {
            initialTheme = savedLocal;
          }
        } catch {
          // ignore
        }
        const mergedSnapshot: LifeOSDataSnapshot = {
          ...snapshot,
          preferences: {
            ...snapshot.preferences,
            theme: initialTheme,
          },
        };
        applyThemeToDOM(initialTheme);
        dataRef.current = mergedSnapshot;
        setData(mergedSnapshot);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load local database.');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const dismissUndo = useCallback(() => setUndoItem(null), []);

  const registerUndo = useCallback(
    <K extends keyof Omit<LifeOSDataSnapshot, 'preferences'>, T extends { id: string }>(
      label: string,
      storeName: StoreName,
      stateKey: K,
      deletedItem: T
    ) => {
      setUndoItem({
        label,
        restore: async () => {
          commitState((prev) => ({
            ...prev,
            [stateKey]: [deletedItem, ...(prev[stateKey] as unknown as T[])],
          }));
          await putInStore(storeName, deletedItem);
          setUndoItem(null);
        },
      });
    },
    [commitState]
  );

  // Preferences
  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      const nextPref: UserPreferences = {
        ...dataRef.current.preferences,
        ...patch,
        id: 'preferences',
      };
      applyThemeToDOM(nextPref.theme);
      commitState((prev) => ({ ...prev, preferences: nextPref }));
      await putInStore('settings', nextPref);
    },
    [commitState]
  );

  const toggleTheme = useCallback(() => {
    const nextTheme: ThemeMode = dataRef.current.preferences.theme === 'dark' ? 'light' : 'dark';
    const nextPref: UserPreferences = {
      ...dataRef.current.preferences,
      theme: nextTheme,
      id: 'preferences',
    };
    applyThemeToDOM(nextTheme);
    commitState((prev) => ({ ...prev, preferences: nextPref }));
    void putInStore('settings', nextPref);
  }, [commitState]);

  // Tasks (with recurring task support)
  const saveTask = useCallback(
    async (input: Omit<TaskItem, 'id' | 'createdAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const prev = dataRef.current;
      const existing = input.id ? prev.tasks.find((t) => t.id === input.id) : undefined;
      const saved: TaskItem = {
        id: existing ? existing.id : generateId(),
        createdAt: existing ? existing.createdAt : now,
        title: input.title,
        notes: input.notes,
        priority: input.priority,
        dueDate: input.dueDate,
        dueTime: input.dueTime,
        category: input.category,
        recurrence: input.recurrence || 'none',
        completed: input.completed,
        completedAt: input.completed ? input.completedAt || now : undefined,
      };
      commitState((curr) => ({
        ...curr,
        tasks: existing ? curr.tasks.map((t) => (t.id === saved.id ? saved : t)) : [saved, ...curr.tasks],
      }));
      await putInStore('tasks', saved);
    },
    [commitState]
  );

  const toggleTask = useCallback(
    async (id: string) => {
      const now = new Date().toISOString();
      const prev = dataRef.current;
      const target = prev.tasks.find((t) => t.id === id);
      if (!target) return;

      const completed = !target.completed;
      const updated: TaskItem = {
        ...target,
        completed,
        completedAt: completed ? now : undefined,
      };
      let nextRecurring: TaskItem | undefined;

      if (completed && target.recurrence && target.recurrence !== 'none') {
        const nextDue = getNextRecurrenceDate(target.dueDate, target.recurrence);
        if (nextDue) {
          const alreadyExists = prev.tasks.some(
            (t) =>
              !t.completed &&
              t.title === target.title &&
              t.dueDate === nextDue &&
              t.recurrence === target.recurrence
          );
          if (!alreadyExists) {
            nextRecurring = {
              id: generateId(),
              title: target.title,
              notes: target.notes,
              priority: target.priority,
              dueDate: nextDue,
              dueTime: target.dueTime,
              category: target.category,
              recurrence: target.recurrence,
              completed: false,
              createdAt: now,
            };
          }
        }
      }

      commitState((curr) => {
        const mapped = curr.tasks.map((t) => (t.id === id ? updated : t));
        return {
          ...curr,
          tasks: nextRecurring ? [nextRecurring, ...mapped] : mapped,
        };
      });

      await putInStore('tasks', updated);
      if (nextRecurring) await putInStore('tasks', nextRecurring);
    },
    [commitState]
  );

  const deleteTask = useCallback(
    async (id: string) => {
      const target = dataRef.current.tasks.find((t) => t.id === id);
      commitState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
      }));
      await deleteFromStore('tasks', id);
      if (target) {
        registerUndo(`Deleted task "${target.title}"`, 'tasks', 'tasks', target);
      }
    },
    [commitState, registerUndo]
  );

  // Study Subjects, Topics, Sessions, Assignments, Study Goals
  const saveSubject = useCallback(
    async (input: Omit<StudySubject, 'id' | 'createdAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const existing = input.id ? dataRef.current.subjects.find((s) => s.id === input.id) : undefined;
      const saved: StudySubject = {
        id: existing ? existing.id : generateId(),
        createdAt: existing ? existing.createdAt : now,
        name: input.name,
        examDate: input.examDate || undefined,
        targetHours: input.targetHours,
      };
      commitState((curr) => ({
        ...curr,
        subjects: existing
          ? curr.subjects.map((s) => (s.id === saved.id ? saved : s))
          : [...curr.subjects, saved],
      }));
      await putInStore('subjects', saved);
    },
    [commitState]
  );

  const deleteSubject = useCallback(
    async (subjectId: string) => {
      const prev = dataRef.current;
      const topicIds = prev.topics.filter((t) => t.subjectId === subjectId).map((t) => t.id);
      const sessionIds = prev.studySessions.filter((s) => s.subjectId === subjectId).map((s) => s.id);
      const assignmentIds = prev.assignments.filter((a) => a.subjectId === subjectId).map((a) => a.id);

      commitState((curr) => ({
        ...curr,
        subjects: curr.subjects.filter((s) => s.id !== subjectId),
        topics: curr.topics.filter((t) => t.subjectId !== subjectId),
        studySessions: curr.studySessions.filter((s) => s.subjectId !== subjectId),
        assignments: curr.assignments.filter((a) => a.subjectId !== subjectId),
      }));

      await deleteFromStore('subjects', subjectId);
      await Promise.all([
        ...topicIds.map((id) => deleteFromStore('topics', id)),
        ...sessionIds.map((id) => deleteFromStore('studySessions', id)),
        ...assignmentIds.map((id) => deleteFromStore('assignments', id)),
      ]);
    },
    [commitState]
  );

  const saveTopic = useCallback(
    async (input: Omit<StudyTopic, 'id' | 'createdAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const existing = input.id ? dataRef.current.topics.find((t) => t.id === input.id) : undefined;
      const saved: StudyTopic = {
        id: existing ? existing.id : generateId(),
        createdAt: existing ? existing.createdAt : now,
        subjectId: input.subjectId,
        title: input.title,
        completed: input.completed,
        revisionDate: input.revisionDate || undefined,
        revisionDone: input.revisionDone ?? false,
      };
      commitState((curr) => ({
        ...curr,
        topics: existing
          ? curr.topics.map((t) => (t.id === saved.id ? saved : t))
          : [...curr.topics, saved],
      }));
      await putInStore('topics', saved);
    },
    [commitState]
  );

  const toggleTopicCompleted = useCallback(
    async (id: string) => {
      const existing = dataRef.current.topics.find((t) => t.id === id);
      if (!existing) return;
      const updated: StudyTopic = { ...existing, completed: !existing.completed };
      commitState((curr) => ({
        ...curr,
        topics: curr.topics.map((t) => (t.id === id ? updated : t)),
      }));
      await putInStore('topics', updated);
    },
    [commitState]
  );

  const toggleTopicRevision = useCallback(
    async (id: string) => {
      const existing = dataRef.current.topics.find((t) => t.id === id);
      if (!existing) return;
      const updated: StudyTopic = { ...existing, revisionDone: !existing.revisionDone };
      commitState((curr) => ({
        ...curr,
        topics: curr.topics.map((t) => (t.id === id ? updated : t)),
      }));
      await putInStore('topics', updated);
    },
    [commitState]
  );

  const deleteTopic = useCallback(
    async (id: string) => {
      commitState((curr) => ({
        ...curr,
        topics: curr.topics.filter((t) => t.id !== id),
      }));
      await deleteFromStore('topics', id);
    },
    [commitState]
  );

  const addStudySession = useCallback(
    async (input: Omit<StudySession, 'id' | 'createdAt'>) => {
      const saved: StudySession = {
        ...input,
        id: generateId(),
        createdAt: new Date().toISOString(),
      };
      commitState((curr) => ({
        ...curr,
        studySessions: [saved, ...curr.studySessions],
      }));
      await putInStore('studySessions', saved);
    },
    [commitState]
  );

  const deleteStudySession = useCallback(
    async (id: string) => {
      commitState((curr) => ({
        ...curr,
        studySessions: curr.studySessions.filter((s) => s.id !== id),
      }));
      await deleteFromStore('studySessions', id);
    },
    [commitState]
  );

  const saveAssignment = useCallback(
    async (input: Omit<StudyAssignment, 'id' | 'createdAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const existing = input.id ? dataRef.current.assignments.find((a) => a.id === input.id) : undefined;
      const saved: StudyAssignment = {
        id: existing ? existing.id : generateId(),
        createdAt: existing ? existing.createdAt : now,
        subjectId: input.subjectId,
        title: input.title,
        dueDate: input.dueDate,
        completed: input.completed,
        notes: input.notes,
      };
      commitState((curr) => ({
        ...curr,
        assignments: existing
          ? curr.assignments.map((a) => (a.id === saved.id ? saved : a))
          : [saved, ...curr.assignments],
      }));
      await putInStore('assignments', saved);
    },
    [commitState]
  );

  const toggleAssignment = useCallback(
    async (id: string) => {
      const existing = dataRef.current.assignments.find((a) => a.id === id);
      if (!existing) return;
      const updated: StudyAssignment = { ...existing, completed: !existing.completed };
      commitState((curr) => ({
        ...curr,
        assignments: curr.assignments.map((a) => (a.id === id ? updated : a)),
      }));
      await putInStore('assignments', updated);
    },
    [commitState]
  );

  const deleteAssignment = useCallback(
    async (id: string) => {
      const target = dataRef.current.assignments.find((a) => a.id === id);
      commitState((curr) => ({
        ...curr,
        assignments: curr.assignments.filter((a) => a.id !== id),
      }));
      await deleteFromStore('assignments', id);
      if (target) {
        registerUndo(`Deleted assignment "${target.title}"`, 'assignments', 'assignments', target);
      }
    },
    [commitState, registerUndo]
  );

  const saveStudyGoal = useCallback(
    async (input: Omit<StudyGoal, 'id' | 'createdAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const existing = input.id ? dataRef.current.studyGoals.find((g) => g.id === input.id) : undefined;
      const saved: StudyGoal = {
        id: existing ? existing.id : generateId(),
        createdAt: existing ? existing.createdAt : now,
        title: input.title,
        targetHours: input.targetHours,
        deadline: input.deadline || undefined,
        completed: input.completed,
      };
      commitState((curr) => ({
        ...curr,
        studyGoals: existing
          ? curr.studyGoals.map((g) => (g.id === saved.id ? saved : g))
          : [saved, ...curr.studyGoals],
      }));
      await putInStore('studyGoals', saved);
    },
    [commitState]
  );

  const toggleStudyGoal = useCallback(
    async (id: string) => {
      const existing = dataRef.current.studyGoals.find((g) => g.id === id);
      if (!existing) return;
      const updated: StudyGoal = { ...existing, completed: !existing.completed };
      commitState((curr) => ({
        ...curr,
        studyGoals: curr.studyGoals.map((g) => (g.id === id ? updated : g)),
      }));
      await putInStore('studyGoals', updated);
    },
    [commitState]
  );

  const deleteStudyGoal = useCallback(
    async (id: string) => {
      commitState((curr) => ({
        ...curr,
        studyGoals: curr.studyGoals.filter((g) => g.id !== id),
      }));
      await deleteFromStore('studyGoals', id);
    },
    [commitState]
  );

  // Goals & Habits
  const saveGoal = useCallback(
    async (input: Omit<GoalItem, 'id' | 'createdAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const existing = input.id ? dataRef.current.goals.find((g) => g.id === input.id) : undefined;
      const clampedProgress = Math.max(0, Math.min(100, input.progress));
      const saved: GoalItem = {
        id: existing ? existing.id : generateId(),
        createdAt: existing ? existing.createdAt : now,
        title: input.title,
        description: input.description,
        category: input.category,
        targetDate: input.targetDate,
        progress: clampedProgress,
        completed: input.completed || clampedProgress >= 100,
      };
      commitState((curr) => ({
        ...curr,
        goals: existing
          ? curr.goals.map((g) => (g.id === saved.id ? saved : g))
          : [saved, ...curr.goals],
      }));
      await putInStore('goals', saved);
    },
    [commitState]
  );

  const deleteGoal = useCallback(
    async (id: string) => {
      const target = dataRef.current.goals.find((g) => g.id === id);
      commitState((curr) => ({
        ...curr,
        goals: curr.goals.filter((g) => g.id !== id),
      }));
      await deleteFromStore('goals', id);
      if (target) {
        registerUndo(`Deleted goal "${target.title}"`, 'goals', 'goals', target);
      }
    },
    [commitState, registerUndo]
  );

  const saveHabit = useCallback(
    async (
      input: Omit<HabitItem, 'id' | 'createdAt' | 'completedDates'> & {
        id?: string;
        completedDates?: string[];
      }
    ) => {
      const now = new Date().toISOString();
      const existing = input.id ? dataRef.current.habits.find((h) => h.id === input.id) : undefined;
      const saved: HabitItem = {
        id: existing ? existing.id : generateId(),
        createdAt: existing ? existing.createdAt : now,
        title: input.title,
        frequency: input.frequency,
        targetDaysOfWeek: input.targetDaysOfWeek,
        completedDates: existing ? existing.completedDates : input.completedDates || [],
      };
      commitState((curr) => ({
        ...curr,
        habits: existing
          ? curr.habits.map((h) => (h.id === saved.id ? saved : h))
          : [...curr.habits, saved],
      }));
      await putInStore('habits', saved);
    },
    [commitState]
  );

  const toggleHabitDate = useCallback(
    async (habitId: string, dateStr: string) => {
      const existing = dataRef.current.habits.find((h) => h.id === habitId);
      if (!existing) return;
      const exists = existing.completedDates.includes(dateStr);
      const completedDates = exists
        ? existing.completedDates.filter((d) => d !== dateStr)
        : [...existing.completedDates, dateStr].sort();
      const updated: HabitItem = { ...existing, completedDates };
      commitState((curr) => ({
        ...curr,
        habits: curr.habits.map((h) => (h.id === habitId ? updated : h)),
      }));
      await putInStore('habits', updated);
    },
    [commitState]
  );

  const deleteHabit = useCallback(
    async (id: string) => {
      const target = dataRef.current.habits.find((h) => h.id === id);
      commitState((curr) => ({
        ...curr,
        habits: curr.habits.filter((h) => h.id !== id),
      }));
      await deleteFromStore('habits', id);
      if (target) {
        registerUndo(`Deleted habit "${target.title}"`, 'habits', 'habits', target);
      }
    },
    [commitState, registerUndo]
  );

  // Notes & Ideas
  const saveNote = useCallback(
    async (input: Omit<NoteItem, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const existing = input.id ? dataRef.current.notes.find((n) => n.id === input.id) : undefined;
      const saved: NoteItem = {
        id: existing ? existing.id : generateId(),
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
        title: input.title,
        content: input.content,
        category: input.category,
        kind: input.kind,
        pinned: input.pinned,
        audioDataUrl: input.audioDataUrl ?? existing?.audioDataUrl,
      };
      commitState((curr) => ({
        ...curr,
        notes: existing
          ? curr.notes.map((n) => (n.id === saved.id ? saved : n))
          : [saved, ...curr.notes],
      }));
      await putInStore('notes', saved);
    },
    [commitState]
  );

  const togglePinNote = useCallback(
    async (id: string) => {
      const existing = dataRef.current.notes.find((n) => n.id === id);
      if (!existing) return;
      const updated: NoteItem = {
        ...existing,
        pinned: !existing.pinned,
        updatedAt: new Date().toISOString(),
      };
      commitState((curr) => ({
        ...curr,
        notes: curr.notes.map((n) => (n.id === id ? updated : n)),
      }));
      await putInStore('notes', updated);
    },
    [commitState]
  );

  const deleteNote = useCallback(
    async (id: string) => {
      const target = dataRef.current.notes.find((n) => n.id === id);
      commitState((curr) => ({
        ...curr,
        notes: curr.notes.filter((n) => n.id !== id),
      }));
      await deleteFromStore('notes', id);
      if (target) {
        registerUndo(`Deleted note "${target.title}"`, 'notes', 'notes', target);
      }
    },
    [commitState, registerUndo]
  );

  // Projects
  const saveProject = useCallback(
    async (input: Omit<ProjectItem, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const existing = input.id ? dataRef.current.projects.find((p) => p.id === input.id) : undefined;
      const saved: ProjectItem = {
        id: existing ? existing.id : generateId(),
        createdAt: existing ? existing.createdAt : now,
        updatedAt: now,
        title: input.title,
        description: input.description,
        status: input.status,
        deadline: input.deadline || undefined,
        tasks: input.tasks,
      };
      commitState((curr) => ({
        ...curr,
        projects: existing
          ? curr.projects.map((p) => (p.id === saved.id ? saved : p))
          : [saved, ...curr.projects],
      }));
      await putInStore('projects', saved);
    },
    [commitState]
  );

  const deleteProject = useCallback(
    async (id: string) => {
      const target = dataRef.current.projects.find((p) => p.id === id);
      commitState((curr) => ({
        ...curr,
        projects: curr.projects.filter((p) => p.id !== id),
      }));
      await deleteFromStore('projects', id);
      if (target) {
        registerUndo(`Deleted project "${target.title}"`, 'projects', 'projects', target);
      }
    },
    [commitState, registerUndo]
  );

  // Prayer & Islamic Tracker
  const togglePrayerCompleted = useCallback(
    async (dateStr: string, prayer: PrayerName) => {
      const existing = dataRef.current.prayerLogs.find((p) => p.id === dateStr);
      const baseCompleted: Record<PrayerName, boolean> = existing
        ? { ...existing.completed }
        : { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false };
      baseCompleted[prayer] = !baseCompleted[prayer];
      const saved: PrayerDayLog = {
        id: dateStr,
        date: dateStr,
        completed: baseCompleted,
      };
      commitState((curr) => ({
        ...curr,
        prayerLogs: existing
          ? curr.prayerLogs.map((p) => (p.id === dateStr ? saved : p))
          : [saved, ...curr.prayerLogs],
      }));
      await putInStore('prayerLogs', saved);
    },
    [commitState]
  );

  const addQuranLog = useCallback(
    async (input: Omit<QuranReadingLog, 'id' | 'createdAt'>) => {
      const saved: QuranReadingLog = {
        ...input,
        id: generateId(),
        createdAt: new Date().toISOString(),
      };
      commitState((curr) => ({
        ...curr,
        quranLogs: [saved, ...curr.quranLogs],
      }));
      await putInStore('quranLogs', saved);
    },
    [commitState]
  );

  const deleteQuranLog = useCallback(
    async (id: string) => {
      commitState((curr) => ({
        ...curr,
        quranLogs: curr.quranLogs.filter((q) => q.id !== id),
      }));
      await deleteFromStore('quranLogs', id);
    },
    [commitState]
  );

  const toggleAdhkarItem = useCallback(
    async (dateStr: string, adhkarId: string) => {
      const existing = dataRef.current.adhkarLogs.find((a) => a.id === dateStr);
      const currentIds = existing ? existing.completedIds : [];
      const nextIds = currentIds.includes(adhkarId)
        ? currentIds.filter((i) => i !== adhkarId)
        : [...currentIds, adhkarId];
      const saved: AdhkarDayLog = {
        id: dateStr,
        date: dateStr,
        completedIds: nextIds,
      };
      commitState((curr) => ({
        ...curr,
        adhkarLogs: existing
          ? curr.adhkarLogs.map((a) => (a.id === dateStr ? saved : a))
          : [saved, ...curr.adhkarLogs],
      }));
      await putInStore('adhkarLogs', saved);
    },
    [commitState]
  );

  const saveIslamicGoal = useCallback(
    async (input: Omit<IslamicGoal, 'id' | 'createdAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const existing = input.id ? dataRef.current.islamicGoals.find((g) => g.id === input.id) : undefined;
      const saved: IslamicGoal = {
        id: existing ? existing.id : generateId(),
        createdAt: existing ? existing.createdAt : now,
        title: input.title,
        category: input.category,
        targetDate: input.targetDate || undefined,
        completed: input.completed,
        notes: input.notes,
      };
      commitState((curr) => ({
        ...curr,
        islamicGoals: existing
          ? curr.islamicGoals.map((g) => (g.id === saved.id ? saved : g))
          : [saved, ...curr.islamicGoals],
      }));
      await putInStore('islamicGoals', saved);
    },
    [commitState]
  );

  const toggleIslamicGoal = useCallback(
    async (id: string) => {
      const existing = dataRef.current.islamicGoals.find((g) => g.id === id);
      if (!existing) return;
      const updated: IslamicGoal = { ...existing, completed: !existing.completed };
      commitState((curr) => ({
        ...curr,
        islamicGoals: curr.islamicGoals.map((g) => (g.id === id ? updated : g)),
      }));
      await putInStore('islamicGoals', updated);
    },
    [commitState]
  );

  const deleteIslamicGoal = useCallback(
    async (id: string) => {
      commitState((curr) => ({
        ...curr,
        islamicGoals: curr.islamicGoals.filter((g) => g.id !== id),
      }));
      await deleteFromStore('islamicGoals', id);
    },
    [commitState]
  );

  const saveFastingLog = useCallback(
    async (entry: Omit<FastingLog, 'id'>) => {
      const saved: FastingLog = { ...entry, id: entry.date };
      commitState((curr) => {
        const existing = curr.fastingLogs.some((f) => f.id === saved.id);
        return {
          ...curr,
          fastingLogs: existing
            ? curr.fastingLogs.map((f) => (f.id === saved.id ? saved : f))
            : [saved, ...curr.fastingLogs],
        };
      });
      await putInStore('fastingLogs', saved);
    },
    [commitState]
  );

  const deleteFastingLog = useCallback(
    async (dateStr: string) => {
      commitState((curr) => ({
        ...curr,
        fastingLogs: curr.fastingLogs.filter((f) => f.id !== dateStr),
      }));
      await deleteFromStore('fastingLogs', dateStr);
    },
    [commitState]
  );

  // Calendar Events & Reminders
  const saveCalendarEvent = useCallback(
    async (input: Omit<CalendarEvent, 'id' | 'createdAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const existing = input.id ? dataRef.current.calendarEvents.find((e) => e.id === input.id) : undefined;
      const saved: CalendarEvent = {
        id: existing ? existing.id : generateId(),
        createdAt: existing ? existing.createdAt : now,
        title: input.title,
        date: input.date,
        time: input.time || undefined,
        kind: input.kind,
        recurringYearly: input.recurringYearly ?? false,
        notes: input.notes || undefined,
      };
      commitState((curr) => ({
        ...curr,
        calendarEvents: existing
          ? curr.calendarEvents.map((e) => (e.id === saved.id ? saved : e))
          : [saved, ...curr.calendarEvents],
      }));
      await putInStore('calendarEvents', saved);
    },
    [commitState]
  );

  const deleteCalendarEvent = useCallback(
    async (id: string) => {
      const target = dataRef.current.calendarEvents.find((e) => e.id === id);
      commitState((curr) => ({
        ...curr,
        calendarEvents: curr.calendarEvents.filter((e) => e.id !== id),
      }));
      await deleteFromStore('calendarEvents', id);
      if (target) {
        registerUndo(
          `Deleted event "${target.title}"`,
          'calendarEvents',
          'calendarEvents',
          target
        );
      }
    },
    [commitState, registerUndo]
  );

  // Personal Finance
  const saveTransaction = useCallback(
    async (input: Omit<FinanceTransaction, 'id' | 'createdAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const existing = input.id ? dataRef.current.transactions.find((t) => t.id === input.id) : undefined;
      const saved: FinanceTransaction = {
        id: existing ? existing.id : generateId(),
        createdAt: existing ? existing.createdAt : now,
        type: input.type,
        amount: input.amount,
        category: input.category,
        date: input.date,
        description: input.description,
      };
      commitState((curr) => ({
        ...curr,
        transactions: existing
          ? curr.transactions.map((t) => (t.id === saved.id ? saved : t))
          : [saved, ...curr.transactions],
      }));
      await putInStore('transactions', saved);
    },
    [commitState]
  );

  const deleteTransaction = useCallback(
    async (id: string) => {
      const target = dataRef.current.transactions.find((t) => t.id === id);
      commitState((curr) => ({
        ...curr,
        transactions: curr.transactions.filter((t) => t.id !== id),
      }));
      await deleteFromStore('transactions', id);
      if (target) {
        registerUndo(
          `Deleted ${target.type} "${target.description || target.category}"`,
          'transactions',
          'transactions',
          target
        );
      }
    },
    [commitState, registerUndo]
  );

  const saveBudget = useCallback(
    async (category: string, monthlyLimit: number) => {
      const saved: FinanceBudget = {
        id: category,
        category,
        monthlyLimit,
      };
      commitState((curr) => {
        const exists = curr.budgets.some((b) => b.id === category);
        return {
          ...curr,
          budgets: exists
            ? curr.budgets.map((b) => (b.id === category ? saved : b))
            : [...curr.budgets, saved],
        };
      });
      await putInStore('budgets', saved);
    },
    [commitState]
  );

  const deleteBudget = useCallback(
    async (category: string) => {
      commitState((curr) => ({
        ...curr,
        budgets: curr.budgets.filter((b) => b.id !== category),
      }));
      await deleteFromStore('budgets', category);
    },
    [commitState]
  );

  const saveSavingsGoal = useCallback(
    async (input: Omit<SavingsGoal, 'id' | 'createdAt'> & { id?: string }) => {
      const now = new Date().toISOString();
      const existing = input.id ? dataRef.current.savingsGoals.find((g) => g.id === input.id) : undefined;
      const saved: SavingsGoal = {
        id: existing ? existing.id : generateId(),
        createdAt: existing ? existing.createdAt : now,
        title: input.title,
        targetAmount: input.targetAmount,
        savedAmount: input.savedAmount,
        targetDate: input.targetDate || undefined,
      };
      commitState((curr) => ({
        ...curr,
        savingsGoals: existing
          ? curr.savingsGoals.map((g) => (g.id === saved.id ? saved : g))
          : [saved, ...curr.savingsGoals],
      }));
      await putInStore('savingsGoals', saved);
    },
    [commitState]
  );

  const deleteSavingsGoal = useCallback(
    async (id: string) => {
      commitState((curr) => ({
        ...curr,
        savingsGoals: curr.savingsGoals.filter((g) => g.id !== id),
      }));
      await deleteFromStore('savingsGoals', id);
    },
    [commitState]
  );

  // Backup Export / Import / Clear All
  const exportBackupJson = useCallback(() => {
    const payload = createBackupFile(dataRef.current);
    return JSON.stringify(payload, null, 2);
  }, []);

  const importBackupJson = useCallback(
    async (jsonText: string): Promise<{ ok: boolean; error?: string }> => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(jsonText);
      } catch {
        return { ok: false, error: 'Selected file is not valid JSON.' };
      }
      const check = validateBackupPayload(parsed);
      if (!check.valid || !check.backup) {
        return { ok: false, error: check.error || 'Invalid LifeOS backup.' };
      }
      await replaceFullSnapshot(check.backup.data);
      const snapshot = await loadFullSnapshot();
      applyThemeToDOM(snapshot.preferences.theme);
      dataRef.current = snapshot;
      setData(snapshot);
      return { ok: true };
    },
    []
  );

  const clearAllData = useCallback(async () => {
    await clearAllStores();
    applyThemeToDOM(DEFAULT_PREFERENCES.theme);
    setUndoItem(null);
    dataRef.current = EMPTY_SNAPSHOT;
    setData(EMPTY_SNAPSHOT);
  }, []);

  return {
    data,
    loading,
    error,
    undoItem,
    dismissUndo,
    updatePreferences,
    toggleTheme,
    saveTask,
    toggleTask,
    deleteTask,
    saveSubject,
    deleteSubject,
    saveTopic,
    toggleTopicCompleted,
    toggleTopicRevision,
    deleteTopic,
    addStudySession,
    deleteStudySession,
    saveAssignment,
    toggleAssignment,
    deleteAssignment,
    saveStudyGoal,
    toggleStudyGoal,
    deleteStudyGoal,
    saveGoal,
    deleteGoal,
    saveHabit,
    toggleHabitDate,
    deleteHabit,
    saveNote,
    togglePinNote,
    deleteNote,
    saveProject,
    deleteProject,
    togglePrayerCompleted,
    addQuranLog,
    deleteQuranLog,
    toggleAdhkarItem,
    saveIslamicGoal,
    toggleIslamicGoal,
    deleteIslamicGoal,
    saveFastingLog,
    deleteFastingLog,
    saveCalendarEvent,
    deleteCalendarEvent,
    saveTransaction,
    deleteTransaction,
    saveBudget,
    deleteBudget,
    saveSavingsGoal,
    deleteSavingsGoal,
    exportBackupJson,
    importBackupJson,
    clearAllData,
  };
}
