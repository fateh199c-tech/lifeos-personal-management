import type {
  AdhkarDayLog,
  CalendarEvent,
  FastingLog,
  FinanceBudget,
  FinanceTransaction,
  GoalItem,
  HabitItem,
  IslamicGoal,
  LifeOSBackupFile,
  LifeOSDataSnapshot,
  NoteItem,
  PrayerDayLog,
  ProjectItem,
  QuranReadingLog,
  SavingsGoal,
  StudyAssignment,
  StudyGoal,
  StudySession,
  StudySubject,
  StudyTopic,
  TaskItem,
  UserPreferences,
} from '../types/lifeos';

const DB_NAME = 'LifeOSDB';
const DB_VERSION = 2;

export const STORE_NAMES = [
  'tasks',
  'subjects',
  'topics',
  'studySessions',
  'assignments',
  'studyGoals',
  'goals',
  'habits',
  'notes',
  'projects',
  'prayerLogs',
  'quranLogs',
  'adhkarLogs',
  'islamicGoals',
  'fastingLogs',
  'calendarEvents',
  'transactions',
  'budgets',
  'savingsGoals',
  'settings',
] as const;

export type StoreName = (typeof STORE_NAMES)[number];

export const DEFAULT_PREFERENCES: UserPreferences = {
  id: 'preferences',
  displayName: '',
  theme: 'light',
  currency: 'PKR',
  onboardingDismissed: false,
  dashboardWidgets: [
    'quickAccess',
    'nextPrayer',
    'todayTasks',
    'priorities',
    'habits',
    'study',
    'finance',
    'deadlines',
  ],
  prayerLocation: {
    city: 'Karachi',
    country: 'Pakistan',
    latitude: 24.8607,
    longitude: 67.0011,
    configured: false,
  },
  prayerMethod: 'Karachi',
  prayerMadhab: 'hanafi',
  prayerAlarms: {
    fajr: { enabled: false, minutesBefore: 0, sound: true, vibrate: true },
    dhuhr: { enabled: false, minutesBefore: 0, sound: true, vibrate: true },
    asr: { enabled: false, minutesBefore: 0, sound: true, vibrate: true },
    maghrib: { enabled: false, minutesBefore: 0, sound: true, vibrate: true },
    isha: { enabled: false, minutesBefore: 0, sound: true, vibrate: true },
  },
  customAdhkar: [],
};

function mergePreferences(saved?: Partial<UserPreferences>): UserPreferences {
  if (!saved) return DEFAULT_PREFERENCES;
  return {
    ...DEFAULT_PREFERENCES,
    ...saved,
    id: 'preferences',
    dashboardWidgets:
      Array.isArray(saved.dashboardWidgets) && saved.dashboardWidgets.length > 0
        ? saved.dashboardWidgets
        : DEFAULT_PREFERENCES.dashboardWidgets,
    prayerLocation: {
      ...DEFAULT_PREFERENCES.prayerLocation,
      ...(saved.prayerLocation || {}),
    },
    prayerAlarms: {
      ...DEFAULT_PREFERENCES.prayerAlarms,
      ...(saved.prayerAlarms || {}),
    },
    customAdhkar: Array.isArray(saved.customAdhkar) ? saved.customAdhkar : [],
  };
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this browser environment.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      for (const store of STORE_NAMES) {
        if (!db.objectStoreNames.contains(store)) {
          db.createObjectStore(store, { keyPath: 'id' });
        }
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB.'));
  });
}

function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB request failed.'));
  });
}

function transactionComplete(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed.'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted.'));
  });
}

export async function putInStore<T extends { id: string }>(
  storeName: StoreName,
  item: T
): Promise<void> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(item);
    await transactionComplete(tx);
  } finally {
    db.close();
  }
}

export async function deleteFromStore(storeName: StoreName, id: string): Promise<void> {
  const db = await openDatabase();
  try {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    await transactionComplete(tx);
  } finally {
    db.close();
  }
}

export async function loadFullSnapshot(): Promise<LifeOSDataSnapshot> {
  const db = await openDatabase();
  try {
    const tx = db.transaction([...STORE_NAMES], 'readonly');
    const [
      tasks,
      subjects,
      topics,
      studySessions,
      assignments,
      studyGoals,
      goals,
      habits,
      notes,
      projects,
      prayerLogs,
      quranLogs,
      adhkarLogs,
      islamicGoals,
      fastingLogs,
      calendarEvents,
      transactions,
      budgets,
      savingsGoals,
      settingsList,
    ] = await Promise.all([
      requestToPromise<TaskItem[]>(tx.objectStore('tasks').getAll()),
      requestToPromise<StudySubject[]>(tx.objectStore('subjects').getAll()),
      requestToPromise<StudyTopic[]>(tx.objectStore('topics').getAll()),
      requestToPromise<StudySession[]>(tx.objectStore('studySessions').getAll()),
      requestToPromise<StudyAssignment[]>(tx.objectStore('assignments').getAll()),
      requestToPromise<StudyGoal[]>(tx.objectStore('studyGoals').getAll()),
      requestToPromise<GoalItem[]>(tx.objectStore('goals').getAll()),
      requestToPromise<HabitItem[]>(tx.objectStore('habits').getAll()),
      requestToPromise<NoteItem[]>(tx.objectStore('notes').getAll()),
      requestToPromise<ProjectItem[]>(tx.objectStore('projects').getAll()),
      requestToPromise<PrayerDayLog[]>(tx.objectStore('prayerLogs').getAll()),
      requestToPromise<QuranReadingLog[]>(tx.objectStore('quranLogs').getAll()),
      requestToPromise<AdhkarDayLog[]>(tx.objectStore('adhkarLogs').getAll()),
      requestToPromise<IslamicGoal[]>(tx.objectStore('islamicGoals').getAll()),
      requestToPromise<FastingLog[]>(tx.objectStore('fastingLogs').getAll()),
      requestToPromise<CalendarEvent[]>(tx.objectStore('calendarEvents').getAll()),
      requestToPromise<FinanceTransaction[]>(tx.objectStore('transactions').getAll()),
      requestToPromise<FinanceBudget[]>(tx.objectStore('budgets').getAll()),
      requestToPromise<SavingsGoal[]>(tx.objectStore('savingsGoals').getAll()),
      requestToPromise<UserPreferences[]>(tx.objectStore('settings').getAll()),
    ]);
    await transactionComplete(tx);

    const savedPref = settingsList.find((s) => s.id === 'preferences');
    return {
      tasks,
      subjects,
      topics,
      studySessions,
      assignments,
      studyGoals,
      goals,
      habits,
      notes,
      projects,
      prayerLogs,
      quranLogs,
      adhkarLogs,
      islamicGoals,
      fastingLogs,
      calendarEvents,
      transactions,
      budgets,
      savingsGoals,
      preferences: mergePreferences(savedPref),
    };
  } finally {
    db.close();
  }
}

export async function replaceFullSnapshot(
  rawSnapshot: LifeOSBackupFile['data']
): Promise<void> {
  const db = await openDatabase();
  try {
    const tx = db.transaction([...STORE_NAMES], 'readwrite');
    for (const name of STORE_NAMES) {
      tx.objectStore(name).clear();
    }
    const putList = <T extends { id: string }>(store: StoreName, list?: T[]) => {
      for (const item of list || []) {
        tx.objectStore(store).put(item);
      }
    };

    putList('tasks', rawSnapshot.tasks);
    putList('subjects', rawSnapshot.subjects);
    putList('topics', rawSnapshot.topics);
    putList('studySessions', rawSnapshot.studySessions);
    putList('assignments', rawSnapshot.assignments);
    putList('studyGoals', rawSnapshot.studyGoals);
    putList('goals', rawSnapshot.goals);
    putList('habits', rawSnapshot.habits);
    putList('notes', rawSnapshot.notes);
    putList('projects', rawSnapshot.projects);
    putList('prayerLogs', rawSnapshot.prayerLogs);
    putList('quranLogs', rawSnapshot.quranLogs);
    putList('adhkarLogs', rawSnapshot.adhkarLogs);
    putList('islamicGoals', rawSnapshot.islamicGoals);
    putList('fastingLogs', rawSnapshot.fastingLogs);
    putList('calendarEvents', rawSnapshot.calendarEvents);
    putList('transactions', rawSnapshot.transactions);
    putList('budgets', rawSnapshot.budgets);
    putList('savingsGoals', rawSnapshot.savingsGoals);
    tx.objectStore('settings').put(mergePreferences(rawSnapshot.preferences));

    await transactionComplete(tx);
  } finally {
    db.close();
  }
}

export async function clearAllStores(): Promise<void> {
  const db = await openDatabase();
  try {
    const tx = db.transaction([...STORE_NAMES], 'readwrite');
    for (const name of STORE_NAMES) {
      tx.objectStore(name).clear();
    }
    await transactionComplete(tx);
  } finally {
    db.close();
  }
}

export function createBackupFile(snapshot: LifeOSDataSnapshot): LifeOSBackupFile {
  return {
    app: 'LifeOS',
    version: 2,
    exportedAt: new Date().toISOString(),
    data: snapshot,
  };
}
